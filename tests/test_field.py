"""Public field edition: coverage, release boundaries and historical accounting."""
import base64
from collections import Counter
import gzip
import json
from pathlib import Path
import tempfile
import unittest

from scripts.build import annual
from scripts.field import build_field, read_snapshot, SITES


class FieldEditionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = read_snapshot()

    def records(self, table):
        columns, rows = self.data["grids"][table]
        return (dict(zip(columns, row, strict=True)) for row in rows)

    def test_world_agrees_with_harvest_explorer(self):
        columns, rows = annual()
        records = [dict(zip(columns, r, strict=True)) for r in rows]
        expected = {(r["iso3"], int(r["year"])):
                    (float(r["fruit_t"]) if r["fruit_t"] != "" else None,
                     r["fruit_flag"] or None) for r in records}
        self.assertEqual(expected, {(r["iso3"], r["year"]): (r["fruit_t"], r["fruit_flag"])
                                    for r in self.records("annual")})

    def test_monthly_measurements(self):
        dates = {(r["site"], r["period"]): r for r in self.records("scenes")}
        self.assertEqual(len(dates), 428)
        self.assertEqual(sum(r["ndvi"] is not None for r in dates.values()), 411)
        self.assertEqual(sum(r["landscape_ndvi"] is not None for r in dates.values()), 416)
        for site in SITES:
            field = self.data["fields"][site]
            self.assertEqual(len(base64.b64decode(field["bits"], validate=True)), 1250)
            for month, grid in field["layers"].items():
                self.assertIsNotNone(dates[site, month]["landscape_ndvi"])
                self.assertEqual(len(base64.b64decode(grid, validate=True)), 10000)
        self.assertEqual(sum(r["jaen"] is None for r in self.records("prices")), 3)

    def test_replays_have_matching_observations(self):
        counts = Counter()
        for row in self.records("traces"):
            counts[f'{row["study"]}-{row["weeks"]}-{row["stress"]}'] += 1
            self.assertLess(row["origin"], row["target"])
            self.assertLessEqual(row["train_last_available"], row["origin"])
        self.assertEqual(len(counts), 42)
        self.assertEqual(counts, {k: v["n"] for k, v in self.data["forecasts"].items()})

    def test_public_summary_boundary(self):
        self.assertEqual(set(self.data), {"fields", "geo", "rgb", "spots", "forecasts",
                                         "sources", "grids", "stressTests", "studies", "audit"})
        for headers, _ in self.data["grids"].values():
            self.assertTrue(set(headers).isdisjoint({
                "receipt", "receipt_sha256", "market", "nav", "entry_price", "exit_price"}))
        self.assertEqual(set(self.data["studies"]), {"CORN", "SOYB"})
        for ticker, study in self.data["studies"].items():
            self.assertEqual(set(study), {"start", "end", "sessions", "variants"})
            cases = self.data["audit"][ticker]["cases"]
            self.assertEqual(set(cases), set(study["variants"]))
            self.assertEqual(len(cases), 18)
            for key, case in study["variants"].items():
                self.assertTrue(set(case).isdisjoint({"trades", "events", "orders", "prices"}))
                self.assertTrue(all(isinstance(x, (int, float)) for x in cases[key].values()))
                curve = case["curve"]
                self.assertEqual(len(curve), 61)
                self.assertEqual(curve[0]["session"], study["start"])
                self.assertEqual(curve[-1]["session"], study["end"])
                self.assertEqual([p["session"][0:7] for p in curve[1:]],
                                 [f"{y}-{m:02}" for y in range(2012, 2027) for m in (3, 6, 9, 12)])
                for point in curve:
                    self.assertEqual(set(point), {"session", "strategy", "passive",
                                                  "drawdown", "buyDrawdown"})
                for field, summary in (("strategy", "strategy"), ("passive", "buy_hold")):
                    self.assertAlmostEqual(curve[-1][field], 100 * (1 + case[summary]["total"]),
                                           delta=.00501)

    def test_project_relative_field_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            build_field(out)
            page = (out / "index.html").read_text()
            self.assertNotIn("@@", page)
            self.assertIn('src="field/links.js"', page)
            self.assertIn('src="field/site.js"', page)
            self.assertNotIn("base64,", page)
            with gzip.open(out / "field" / "observations.bin") as f:
                public = json.load(f)
            self.assertEqual(len(list((out / "field").glob("*.webp"))), 8)
            files = [url for months in public["rgb"].values() for url in months.values()]
            self.assertEqual(len(set(files)), 416)
            self.assertTrue(all(url.startswith("field/scenes/") and (out / url).is_file()
                                for url in files))
