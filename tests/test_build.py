from datetime import date
from pathlib import Path
import csv
import io
import json
import re
import sys
import subprocess
import tempfile
import unittest
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))
from build import build
from collectors import namebio
from records import stat_cells, adjusted_price


class MarketTests(unittest.TestCase):
    def test_real_capture_and_reported_window_semantics(self):
        edition = json.loads((ROOT / "data/market.json").read_text())
        names = {r["extension"]: r for r in edition["records"]}
        self.assertTrue({".ca", ".games", ".lol"} <= names.keys())
        self.assertIn("1y", names[".ca"]["periods"])
        self.assertTrue(all(r["periods"]["all"]["sale_count"] > 0 for r in names.values()))
        self.assertTrue(re.fullmatch("[0-9a-f]{64}", edition["source_sha256"]))
        self.assertIn("—", stat_cells({"sale_count": 0, "price_sum": 0, "price_avg": 0, "price_max": 0}))

    def test_default_comparison_shows_the_adjusted_mean_and_keeps_profile_columns(self):
        stats = dict(sale_count=9, price_sum=5069, price_max=1000, price_avg=563.22)
        self.assertEqual(adjusted_price(stats), '$508.63')
        self.assertEqual(stat_cells(stats).count('<td>'), 4)
        self.assertIn('<td>$563.22</td><td>$508.63</td><td>$1,000</td>', stat_cells(stats, preview=True))
        for case in [dict(sale_count=0), dict(sale_count=1), dict(price_sum=40), dict(price_max=1)]:
            self.assertEqual(adjusted_price({**stats, **case}), '—')

    def test_invalid_or_truncated_refresh_keeps_last_good_result(self):
        with tempfile.TemporaryDirectory() as d:
            original = (ROOT / "data/market.json").read_bytes()
            path = Path(d) / "market.json"
            path.write_bytes(original)
            with self.assertRaises(ValueError):
                namebio.refresh(path, date.today(), b"error page")
            self.assertEqual(path.read_bytes(), original)

    def test_new_compound_idn_and_duplicate_extension(self):
        headings = ["extension"] + [f"{p}_{f}" for p in namebio.PERIODS for f in namebio.FIELDS]
        fp = io.StringIO()
        w = csv.DictWriter(fp, headings)
        w.writeheader()
        row = {h: 0 for h in headings}
        row.update(
            extension=".café.uk", all_sale_count=1, all_price_avg=200, all_price_sum=200, all_price_max=200
        )
        w.writerow(row)
        result = namebio.parse(fp.getvalue().encode(), date.today())
        self.assertEqual(result["records"][0]["extension"], ".café.uk")
        self.assertRegex(result["records"][0]["slug"], r"^tld-[a-z0-9]+(?:-[a-z0-9]+)*$")
        w.writerow(row)
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            namebio.parse(fp.getvalue().encode(), date.today())

    def test_trailing_space_rows_preserve_complementary_published_windows(self):
        columns = ["extension"] + [f"{p}_{f}" for p in namebio.PERIODS for f in namebio.FIELDS]
        stream = io.StringIO()
        writer = csv.DictWriter(stream, columns)
        writer.writeheader()
        source = dict.fromkeys(columns, 0)
        writer.writerow({**source, "extension": ".bot", "all_sale_count": 78, "1y_sale_count": 47})
        writer.writerow({**source, "extension": ".bot ", "all_retail_sale_count": 47, "5y_sale_count": 78})
        edition = namebio.parse(stream.getvalue().encode(), date.today())
        self.assertEqual(edition["source_rows"], 2)
        self.assertEqual(len(edition["records"]), 1)
        periods = edition["records"][0]["periods"]
        self.assertEqual(
            [periods[p]["sale_count"] for p in ("all", "1y", "all_retail", "5y")], [78, 47, 47, 78]
        )

        # Replaying a corrected single-row export must preserve every period.
        unified = io.StringIO()
        writer = csv.DictWriter(unified, columns)
        writer.writeheader()
        writer.writerow({**source, "extension": ".bot", "all_sale_count": 78, "1y_sale_count": 47,
                         "all_retail_sale_count": 47, "5y_sale_count": 78})
        fixed = namebio.parse(unified.getvalue().encode(), date.today())
        self.assertEqual(fixed["source_rows"], 1)
        self.assertEqual(fixed["records"], edition["records"])

    def test_timeline_builder_and_importer(self):
        # Both builders use local modules named build and search_metadata.
        subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "tests", "-v"],
                       cwd=ROOT / "merged/tldtimeline", check=True)

    def test_all_routes_have_one_canonical_and_capture_backs_the_default(self):
        build(ROOT)
        site = ROOT / "dist"
        data = json.loads((site / "data/market.json").read_text())
        urls = [e.text for e in ET.parse(site / "sitemap.xml").findall(".//{*}loc")]
        archive = site / "domainsales"
        sales = "https://coolcode.ca/domainalmanac/domainsales/"
        profiles = {e.text for e in ET.parse(archive / "sitemap.xml").findall(".//{*}loc")}
        self.assertIn(sales + "records/linux/", profiles)
        self.assertEqual({url for url in urls if url.startswith(sales)}, profiles | {sales})
        self.assertEqual(len(urls), len(set(urls)))
        self.assertEqual(len(urls), len(data["records"]) + 4 + len(profiles))
        timeline = "https://coolcode.ca/domainalmanac/tldtimeline/"
        self.assertIn(timeline, urls)
        history = site / "tldtimeline"
        doc = (history / "index.html").read_text()
        self.assertIn('data-tool-id="tldtimeline"', doc)
        self.assertEqual(doc.count('/assets/tool-metrics.js'), 1)
        self.assertIn("https://github.com/jsdyer/domainalmanac/tree/main/merged/tldtimeline", doc)
        self.assertIn("https://coolcode.ca/report/?tool=tldtimeline", doc)
        self.assertIn('href="../../tldtimeline/#left=ca&amp;right=com"', (site / "records/tld-ca/index.html").read_text())
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', doc)[1])['@graph']
        self.assertEqual(graph[0]["url"], timeline)
        dates = json.loads((history / "data/settings.json").read_text())["editions"]
        self.assertEqual([entry["distribution"]["contentUrl"] for entry in graph[1:]],
                         [timeline + "data/" + date + ".json" for date in dates])
        for source in (ROOT / "merged/tldtimeline/web/data").glob("*.json"):
            self.assertEqual(source.read_bytes(), (history / "data" / source.name).read_bytes())
        shared = re.search(r'data-ext="([^"]+)"', (site / "index.html").read_text())[1].split()
        self.assertIn("ca", shared)
        self.assertIn("com", shared)
        self.assertNotIn("co.uk", shared)
        self.assertNotIn("eth", shared)
        child = (archive / "index.html").read_text()
        self.assertIn('data-tool-id="domainsales"', child)
        self.assertEqual(child.count('/assets/tool-metrics.js'), 1)
        self.assertIn("https://github.com/jsdyer/domainalmanac/tree/main/merged/domainsales", child)
        for source in (ROOT / "merged/domainsales/web/data").rglob("*.json"):
            self.assertEqual(source.read_bytes(), (archive / source.relative_to(ROOT / "merged/domainsales/web")).read_bytes())
        self.assertIn("https://coolcode.ca/domainalmanac/registrar-fees/", urls)
        for ext in ("com", "net"):
            self.assertIn("registrar-fees/?extension=" + ext, (site / f"records/tld-{ext}/index.html").read_text())
        for url in urls:
            path = site / url.split("/domainalmanac/", 1)[1] / "index.html"
            html = path.read_text()
            icon = re.search(r'rel="icon" href="([^?"]+)', html)
            if url == timeline:
                self.assertEqual((path.parent / icon[1]).resolve(), history / "favicon.svg")
            elif url.startswith(sales):
                self.assertEqual(html.count('/assets/tool-metrics.js'), 1)
                self.assertIn('data-tool-id="domainsales"', html)
                if icon[1].startswith('/'):
                    self.assertEqual(icon[1], '/domainalmanac/domainsales/favicon.svg')
                else:
                    self.assertEqual((path.parent / icon[1]).resolve(), archive / "favicon.svg")
            else:
                self.assertEqual((path.parent / icon[1]).resolve(), site / "favicon.svg")
            self.assertEqual(html.count('rel="canonical"'), 1)
            self.assertIn(f'rel="canonical" href="{url}"', html)
        home = (site / "index.html").read_text()
        self.assertIn('period=1y&amp;measure=price_sum#board', home)
        self.assertIn('period=all&amp;measure=price_max#board', home)
        self.assertIn(data["checked_at"], home)
        self.assertNotIn("{{", home)
        self.assertIn("NameBio", home)
        self.assertIn("Voice.com", home)
        index = json.loads((archive / "data/index.json").read_text())
        self.assertIn(f"{index['keywords']:,} retail keywords", home)
        self.assertIn(index["retrieved"], home)
        self.assertEqual(home.count("/assets/tool-metrics.js"), 1)
        self.assertIn('rel="canonical" href="https://coolcode.ca/domainalmanac/"', home)
        self.assertEqual(
            json.loads((site / "data/status.json").read_text())["extensions"], len(data["records"])
        )

class LargestSaleTests(unittest.TestCase):
    def test_one_sale_and_fallback_without_a_recent_sale(self):
        from records import largest_sale
        one = dict(sale_count=1, price_sum=300, price_avg=300, price_max=300)
        self.assertIn("Only one sale", largest_sale({"1y": one}))
        all_time = dict(sale_count=3, price_sum=400, price_avg=133.33, price_max=300)
        card = largest_sale({"1y": {"sale_count": 0}, "all": all_time})
        self.assertIn("75.0%", card)
        self.assertIn("averaging US$50", card)
        self.assertIn("#period-all", card)
