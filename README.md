# IMRNNs project website

The static project site for **IMRNNs: An Efficient Method for Interpretable Dense Retrieval via Embedding Modulation**, published in **Findings of EACL 2026**, March 2026, pages 6324–6337.

[Live website](https://yashsaxena21.github.io/IMRNNs-web/) · [Published paper](https://aclanthology.org/2026.findings-eacl.333/) · [PDF](https://aclanthology.org/2026.findings-eacl.333.pdf) · [DOI](https://doi.org/10.18653/v1/2026.findings-eacl.333) · [PyPI 0.3.2](https://pypi.org/project/imrnns/0.3.2/) · [Code and documentation](https://github.com/YashSaxena21/IMRNNs) · [Model repository](https://huggingface.co/yashsaxena21/IMRNNs) · [Portfolio](https://yashsaxena21.github.io/Portfolio/)

## Content and interaction

The Python examples target the published `imrnns==0.3.2` package and the official 384-dimensional MiniLM–SciFact adapter. Ranking, explanation, and embedding integration share SciFact claim 130 and the same three official document titles. Expected pairwise output is separate from the full 300-query checkpoint evaluation and the paper's seven-benchmark aggregate gains.

The canvas illustrates the modulation stages from Figure 1 with schematic positions and movement. It supports manual steps, pausing, reduced motion, and suspends rendering off screen or in background tabs. All content and usage panels remain visible without JavaScript. With JavaScript, tabs support Left/Right/Home/End keys and copy buttons announce status.

The `theme` localStorage key stores `light` or `dark`; the system preference is used when no preference is saved. Storage access failures are handled.

## Verification

Install the development tools and Chromium:

```bash
npm ci
npx playwright install chromium
npm test
```

Browser checks cover 1440, 768, 390, and 320px widths in both themes, WCAG A/AA checks with axe, sticky-header offsets, code width, keyboard tabs, clipboard output, theme persistence, manual illustration controls, off-screen rendering, reduced motion, denied storage, missing observers, and JavaScript-disabled content.

Run the documentation checks using **Python 3.10–3.12**:

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-checks.txt
python scripts/check_examples.py
python -m unittest discover -s tests -p 'test_*.py'
python scripts/check_links.py --strict --allow-unverified-host www.linkedin.com
```

`check_examples.py` extracts the actual displayed code from `index.html` and executes it against the installed PyPI release. It verifies the ranking and scores, explanation vectors and HTML export, equivalent embedding rankings, local and offline loads, and an upload dry run. Training and submission commands are parsed by the release's actual CLI, including consistent cache/output paths; the check does not run full training or submit a model publicly. First execution downloads the public encoder and adapter and can take several minutes.

`check_links.py` checks local files, unique IDs, internal anchors, citation metadata, structured publication data, and external targets. It also verifies linked GitHub Markdown headings and the portfolio publication anchor. `--local` runs the deterministic offline subset. Access restrictions (HTTP 403/429, plus LinkedIn's HTTP 999) are reported as unverified. Strict mode fails on unverified targets unless their exact host is explicitly allowed with `--allow-unverified-host`. CI allows unverified responses from `www.linkedin.com`, which restricts automated access; missing pages and other broken links on that host still fail.

The same checks run in `.github/workflows/website-checks.yml` on pushes, pull requests, and manual dispatch. External checks require access to the linked public services.

## Files and assets

- `index.html`: content, copyable examples, scholarly metadata, and JSON-LD.
- `styles.css`: light/dark themes, responsive layout, and progressive reveal styling.
- `script.js`: theme, accessible tabs, clipboard, and schematic lifecycle.
- `assets/`: optimized logos, 192px WebP portraits, published BibTeX, and raster sharing card.
- `scripts/`: displayed-code/link checks and a reproducible social-card renderer.
- `tests/`: browser and accessibility checks.

Portraits are served in WebP. Institution and venue logos use white clear-space panels for legibility in both themes. Third-party marks remain their owners' property. See [asset sources](assets/README.md).

To regenerate the 1200×630 PNG sharing image after a branding change:

```bash
node scripts/render_social_card.js
```

## Citation

The website and [downloadable BibTeX](assets/citation.bib) use the published ACL citation. The primary paper destination is ACL Anthology; arXiv remains an additional preprint link.

```bibtex
@inproceedings{saxena-etal-2026-imrnns,
  title = {{IMRNN}s: An Efficient Method for Interpretable Dense Retrieval via Embedding Modulation},
  author = {Saxena, Yash and Padia, Ankur and Gunaratna, Kalpa and Gaur, Manas},
  booktitle = {Findings of the Association for Computational Linguistics: EACL 2026},
  month = mar,
  year = {2026},
  pages = {6324--6337},
  doi = {10.18653/v1/2026.findings-eacl.333},
  url = {https://aclanthology.org/2026.findings-eacl.333/}
}
```
