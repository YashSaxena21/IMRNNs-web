"""Check local files/fragments, scholarly metadata, and public link targets.

Use --local for the deterministic offline subset. --strict also fails on remote
access restrictions. --allow-unverified-host exempts an explicitly named host
from that strict-mode rule; broken links on that host still fail.
"""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen
import argparse
import json
import re
import time

ROOT = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.refs, self.meta = set(), [], {}
        self.duplicates = []
        self.jsonld = ""
        self.in_json = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            if a["id"] in self.ids:
                self.duplicates.append(a["id"])
            self.ids.add(a["id"])
        for key in ("href", "src"):
            if key in a:
                self.refs.append(a[key])
        if tag == "meta":
            self.meta.setdefault(a.get("name", a.get("property")), []).append(a.get("content"))
        self.in_json = tag == "script" and a.get("type") == "application/ld+json"

    def handle_data(self, data):
        if self.in_json:
            self.jsonld += data

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_json = False


def remote(url):
    # Use GET: some real destinations reject HEAD requests.
    for attempt in range(3):
        try:
            request = Request(url, headers={"User-Agent": "IMRNNs-website-link-check/1.0"})
            with urlopen(request, timeout=30) as response:
                status = response.status
                fragment = unquote(urlsplit(url).fragment)
                # Check source anchors on GitHub against its raw Markdown headings.
                if fragment and "github.com/YashSaxena21/IMRNNs" in url:
                    path = urlsplit(url).path
                    rawpath = "README.md" if path == "/YashSaxena21/IMRNNs" else path.split("/blob/main/")[-1]
                    rawurl = "https://raw.githubusercontent.com/YashSaxena21/IMRNNs/main/" + rawpath
                    with urlopen(Request(rawurl, headers={"User-Agent":"IMRNNs-website-link-check/1.0"}), timeout=30) as source:
                        markdown = source.read().decode()
                    headings = re.findall(r"^#+ (.+)$", markdown, flags=re.M)
                    anchors = {re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-") for h in headings}
                    if fragment != "readme" and fragment not in anchors:
                        return ("FAIL", url, "Missing Markdown heading fragment")
                # Verify portfolio deep links against actual element IDs.
                elif fragment and "yashsaxena21.github.io/Portfolio/" in url:
                    source = response.read().decode()
                    if not re.search(r'''id=["']''' + re.escape(fragment) + r'''["']''', source):
                        return ("FAIL", url, "Missing portfolio fragment")
                return ("PASS", url, status)
        except HTTPError as error:
            if error.code in (429, 500, 502, 503, 504) and attempt < 2:
                time.sleep(attempt + 1)
                continue
            host = (urlsplit(url).hostname or "").lower()
            linkedin_restriction = error.code == 999 and host in ("linkedin.com", "www.linkedin.com")
            restricted = error.code in (403, 429) or linkedin_restriction
            return ("UNVERIFIED" if restricted else "FAIL", url, error.code)
        except (URLError, TimeoutError, OSError) as error:
            if attempt < 2:
                continue
            return ("FAIL", url, str(error))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--local", action="store_true")
    parser.add_argument("--strict", action="store_true")
    parser.add_argument(
        "--allow-unverified-host", action="append", default=[], metavar="HOST",
        help="Report access restrictions on this exact host without failing strict mode; repeat as needed.",
    )
    args = parser.parse_args()
    allowed_hosts = {host.lower() for host in args.allow_unverified_host}
    page = Page()
    source = (ROOT / "index.html").read_text()
    page.feed(source)
    failures = []
    if page.duplicates:
        failures.append(f"Duplicate IDs: {page.duplicates}")
    external = set()
    for ref in page.refs:
        parsed = urlsplit(ref)
        if parsed.scheme in ("http", "https"):
            # Font preconnect links are connection hints, not page destinations.
            if parsed.netloc not in ("fonts.googleapis.com", "fonts.gstatic.com"):
                external.add(ref)
        elif parsed.path:
            if not (ROOT / unquote(parsed.path)).is_file():
                failures.append(f"Missing local file: {ref}")
        elif parsed.fragment and parsed.fragment not in page.ids:
            failures.append(f"Missing local anchor: {ref}")
    publication = json.loads(page.jsonld)
    assert publication["@type"] == "ScholarlyArticle"
    assert len(publication["author"]) == len(page.meta["citation_author"]) == 4
    assert page.meta["citation_doi"] == ["10.18653/v1/2026.findings-eacl.333"]
    assert page.meta["og:image:type"] == ["image/png"]
    assert (ROOT / "assets/og-card.png").is_file()
    assert "@inproceedings" in source and "@misc" not in source
    assert 'adapter.score(' not in source
    if not args.local:
        external.update(page.meta["citation_pdf_url"])
        with ThreadPoolExecutor(max_workers=5) as executor:
            for state, url, detail in executor.map(remote, sorted(external)):
                print(state, detail, url)
                host = (urlsplit(url).hostname or "").lower()
                if state == "FAIL" or (state == "UNVERIFIED" and args.strict and host not in allowed_hosts):
                    failures.append(f"{state}: {url}: {detail}")
    for failure in failures:
        print("FAIL", failure)
    if failures:
        raise SystemExit(1)
    print(f"PASS local links, {len(page.ids)} unique IDs, citation and social metadata" + (f", {len(external)} external targets checked" if not args.local else ""))

if __name__ == "__main__":
    main()
