"""Static checks for the GitHub Pages artifact; no external dependencies."""
import json
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
PAGES = [ROOT / "index.html", ROOT / "search/index.html",
         *(ROOT / "projects" / project / "index.html" for project in ("eva", "astra", "eva-linux"))]
ALL_PAGES = [ROOT / "index.html", *sorted(ROOT.glob("**/index.html"))]


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.refs = []
        self.images_without_alt = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            assert attrs["id"] not in self.ids, f"duplicate id: {attrs['id']}"
            self.ids.add(attrs["id"])
        if tag == "img" and "alt" not in attrs:
            self.images_without_alt.append(attrs)
        for name in ("href", "src"):
            if attrs.get(name):
                self.refs.append(attrs[name])


class SiteTests(unittest.TestCase):
    def test_all_local_links_and_images(self):
        for page in ALL_PAGES:
            with self.subTest(page=page.relative_to(ROOT)):
                doc = Document()
                doc.feed(page.read_text())
                self.assertFalse(doc.images_without_alt)
                for ref in doc.refs:
                    parsed = urlsplit(ref)
                    if parsed.scheme or parsed.netloc:
                        continue
                    target = (page.parent / unquote(parsed.path)).resolve() if parsed.path else page
                    if target.is_dir():
                        target /= "index.html"
                    self.assertTrue(target.is_file(), f"{page}: {ref}")
                    if parsed.fragment and target.suffix == ".html":
                        linked = Document()
                        linked.feed(target.read_text())
                        self.assertIn(parsed.fragment, linked.ids, f"{page}: {ref}")

    def test_theme_motion_and_search(self):
        for page in PAGES:
            with self.subTest(page=page.relative_to(ROOT)):
                text = page.read_text()
                for mode in ("dark", "light", "system"):
                    self.assertIn(f'data-set-theme="{mode}"', text)
        home = (ROOT / "index.html").read_text()
        self.assertIn("prefers-reduced-motion", home)
        self.assertIn("prefers-reduced-motion", (ROOT / "assets/pages.css").read_text())
        self.assertIn('html[data-mode="light"] .theme-control::before', home)
        self.assertIn('html[data-mode="light"] .theme-control::before', (ROOT / "assets/pages.css").read_text())
        for name in ("eva", "astra", "eva-linux"):
            self.assertIn(f'href="projects/{name}/"', home)
            self.assertFalse((ROOT / name / "index.html").exists(),
                             "Project Pages reserves the top-level project URL")
        self.assertNotIn("showcase-stage", home)
        self.assertNotIn("product-preview", home)
        self.assertIn('class="project-linux-image"', home)
        for name in ("eva", "astra"):
            self.assertNotIn("product-preview", (ROOT / "projects" / name / "index.html").read_text())
        self.assertNotIn("transform:translateY(-", (ROOT / "assets/pages.css").read_text())
        index = json.loads((ROOT / "projects.json").read_text())
        self.assertGreaterEqual(len(index), 6)
        for entry in index:
            self.assertTrue((ROOT / "search" / urlsplit(entry["url"]).path).resolve().exists())
        self.assertNotIn("aur", (ROOT / "projects/eva/index.html").read_text().lower())

    def test_xml_and_deploy_manifest(self):
        ElementTree.parse(ROOT / "sitemap.xml")
        workflow = (ROOT / ".github/workflows/deploy-pages.yml").read_text()
        for name in ("projects.json", "assets", "projects", "search"):
            self.assertIn(name, workflow)
        self.assertFalse(list(ROOT.glob("assets/*-scene.svg")))


if __name__ == "__main__":
    unittest.main()
