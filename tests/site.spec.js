const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

for (const width of [1440, 768, 390, 320]) {
  for (const theme of ['light', 'dark']) {
    test(`${width}px ${theme}: layout, content, anchors, and accessibility`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('/');
      await page.evaluate(async () => {
        for (const image of document.images) image.loading = 'eager';
        await Promise.all([...document.images].map(image => image.decode().catch(error => { throw new Error(image.src + ': ' + error.message); })));
      });
      await expect(page.locator('header')).toHaveCSS('position', 'sticky');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('h1')).toHaveText('IMRNNs: An Efficient Method for Interpretable Dense Retrieval via Embedding Modulation');
      const headerHeight = await page.locator('header').evaluate(e => e.getBoundingClientRect().height);
      expect(headerHeight).toBeLessThan(width < 600 ? 100 : 85);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(page.locator('.stat-source')).toBeVisible();
      expect(await page.locator('#quick-start pre').first().evaluate(e => e.clientWidth)).toBeGreaterThan(width === 320 ? 255 : 250);
      // Each major navigation target must clear the sticky header.
      for (const id of ['method', 'results', 'use', 'paper']) {
        await page.locator(`.topnav a[href="#${id}"]`).click();
        await expect.poll(() => page.locator(`#${id}`).evaluate(e => Math.round(e.getBoundingClientRect().top))).toBeGreaterThanOrEqual(headerHeight);
      }
      await page.locator('#ecosystem').scrollIntoViewIfNeeded();
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(result.violations).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test('keyboard tabs, copying, theme preference, and skip link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const tab = page.getByRole('tab', { name: 'Rank text' });
  await tab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Explain', exact: true })).toBeFocused();
  await expect(page.locator('#explain')).toBeVisible();
  await expect(page.locator('#quick-start')).toBeHidden();
  await page.keyboard.press('End');
  await expect(page.locator('#embeddings')).toBeVisible();
  await page.keyboard.press('Home');
  await expect(page.locator('#quick-start')).toBeVisible();
  await page.locator('[data-copy-target="code-quick-start"]').click();
  const expected = await page.locator('#code-quick-start').textContent();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  await expect(page.locator('[data-copy-target="code-quick-start"]')).toHaveText('Copied');
  await page.locator('#theme-toggle').click();
  const preference = await page.evaluate(() => localStorage.getItem('theme'));
  expect(['light', 'dark']).toContain(preference);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', preference);
});

test('manual illustration steps, reduced motion, and off-screen rendering', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('#embedding-canvas');
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute('data-rendering', 'false');
  await expect(page.locator('#stage-pill')).toHaveText('Step 1 / 4');
  await page.locator('#viz-next').click();
  await expect(page.locator('#stage-pill')).toHaveText('Step 2 / 4');
  await page.locator('#viz-prev').click();
  await expect(page.locator('#stage-pill')).toHaveText('Step 1 / 4');
  await page.locator('#viz-prev').click();
  await expect(page.locator('#stage-pill')).toHaveText('Step 4 / 4');
  await page.locator('#viz-toggle').click();
  await expect(canvas).toHaveAttribute('data-rendering', 'true');
  await page.locator('h1').scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute('data-rendering', 'false');
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute('data-rendering', 'true');
  await page.locator('#viz-toggle').click();
  await expect(canvas).toHaveAttribute('data-rendering', 'false');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toHaveAttribute('data-rendering', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).toHaveAttribute('data-rendering', 'false');
});

test('JavaScript disabled: all examples and content remain readable', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:8765/');
  await expect(page.locator('#usage-tabs')).toBeHidden();
  for (const id of ['quick-start', 'explain', 'embeddings', 'method', 'training', 'ecosystem']) {
    await expect(page.locator(`#${id}`)).toBeVisible();
    expect(await page.locator(`#${id}`).evaluate(e => getComputedStyle(e).opacity)).toBe('1');
  }
  await expect(page.locator('.stat-source')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await context.close();
});

test('storage denial and missing observers preserve content and controls', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage denied'); } });
    delete window.IntersectionObserver;
    delete window.ResizeObserver;
  });
  await page.goto('/');
  await expect(page.locator('#theme-toggle')).toBeVisible();
  await page.locator('#theme-toggle').click();
  await expect(page.getByRole('tab', { name: 'Rank text' })).toBeVisible();
  await expect(page.locator('#ecosystem')).toHaveCSS('opacity', '1');
});

test('featured rank improvement and released adapter inventory are discoverable', async ({ page }) => {
  await page.goto('/');
  const example = page.locator('#walkthrough');
  await expect(example.getByRole('heading', { name: /yeast gene promoters/ })).toBeVisible();
  await expect(example.locator('.rank-feature-result strong')).toContainText(/Rank 12.*rank 2/);
  await expect(example.getByRole('heading', { name: 'Try a three-title walkthrough' })).toBeVisible();
  const inventory = page.locator('#checkpoints');
  for (const [task, score] of [['CUAD', '0.5630'], ['ContractNLI', '0.4045'], ['ComLQ', '0.8111']]) {
    await expect(inventory.getByRole('row', { name: new RegExp(task + ' ·') })).toContainText(score);
  }
  await expect(page.locator('#code-install')).toContainText('imrnns==0.3.2');
});
