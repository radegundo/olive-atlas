"""Regression checks for the field notes, source coverage and portable site."""
import gzip
import json
from html.parser import HTMLParser
import unittest

from scripts.build import ASSETS, DATA, ROOT, annual


class TestAnnual(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        keys, rows = annual()
        records = [dict(zip(keys, row)) for row in rows]
        cls.table = {(r["iso3"], int(r["year"])): r for r in records}

    def test_spain_rebound(self):
        row = self.table["ESP", 2024]
        self.assertEqual(float(row["fruit_t"]), 8310250)
        self.assertEqual(row["fruit_t_delta"], 3209240)
        self.assertEqual(row["harvested_ha_delta"], -5430)
        self.assertEqual(row["fruit_t_median5"], 5965080)
        self.assertEqual(row["fruit_t_rank"], 1)
        self.assertAlmostEqual(row["area_effect_t"], -13751.93, places=2)

    def test_missing_is_not_zero(self):
        row = self.table["GRC", 2024]
        self.assertEqual(row["fruit_t"], "")
        for key in ("fruit_t_delta", "fruit_t_rank", "fruit_t_share_pct", "yield_effect_t"):
            self.assertIsNone(row[key])
        self.assertTrue(any(r["fruit_t"] and float(r["fruit_t"]) == 0
                            for r in self.table.values()))

    def test_accounting_identity(self):
        self.assertEqual(len(self.table), 2524)
        self.assertEqual(len({k[0] for k in self.table}), 65)
        for row in self.table.values():
            if row["area_effect_t"] is not None:
                self.assertAlmostEqual(row["area_effect_t"] + row["yield_effect_t"],
                                       row["fruit_t_delta"], places=6)


class TestSite(unittest.TestCase):
    def test_map_geometry_matches_every_reporting_location(self):
        geo = json.loads(gzip.decompress((DATA / "countries.json.gz").read_bytes()))
        cols, rows = annual()
        self.assertEqual(set(geo), {row[cols.index("iso3")] for row in rows} - {"WLD"})
        for key, shape in geo.items():
            self.assertTrue(shape["rings"], key)
            for ring in shape["rings"]:
                self.assertGreaterEqual(len(ring), 3, key)
                # The pointer index expects antimeridian crossings to be split.
                longitudes = [point[0] for point in ring]
                self.assertLess(max(longitudes) - min(longitudes), 180, key)
        # Dependencies sharing the same ISO code must not replace the mainland.
        self.assertEqual(geo["AUS"]["name"], "Australia")
        self.assertTrue(any(len(ring) > 500 for ring in geo["AUS"]["rings"]))

    def test_scene_calendar(self):
        data = json.loads((DATA / "catalogue.json").read_bytes())
        scenes = data["scenes"]
        self.assertEqual(len(scenes), 72)
        self.assertEqual(sum(bool(s["photo"]) for s in scenes), 28)
        self.assertEqual(len(data["sites"]), 8)
        for site in data["sites"]:
            rows = [s for s in scenes if s["site_id"] == site["site_id"]]
            self.assertEqual(sorted(int(s["year"]) for s in rows), list(range(2018, 2027)))
            self.assertEqual(len({(s["epsg"], s["xmin_m"], s["ymax_m"]) for s in rows}), 1)

    def test_project_relative_assets(self):
        links = []

        class Collector(HTMLParser):
            def handle_starttag(self, tag, attrs):
                links.extend(v for k, v in attrs if k in ("href", "src") and v)

        Collector().feed((ROOT / "app/harvest.html").read_text())
        self.assertIn("app.js", links)
        for href in links:
            if not href.startswith("#") and href not in ("sources.txt", "./#atlas"):
                self.assertIn(href, ASSETS)
                self.assertTrue((ROOT / "app" / href).is_file())
