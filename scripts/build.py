"""Build the portable static edition with Python 3.11+ and no network."""
from __future__ import annotations

import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import statistics
import struct
import zlib

if __package__:
    from .ndvi import values
    from .field import build_field
else:
    from ndvi import values
    from field import build_field

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
ASSETS = ("harvest.html", "mark.svg", "style.css", "map-scale.js", "globe.js", "app.js", "sat.js",
          "earth.jpg", "dm-sans.woff2", "newsreader.woff2",
          "dm-sans-LICENSE.txt", "newsreader-LICENSE.txt")
METRICS = ("fruit_t", "oil_t", "harvested_ha", "yield_kg_ha")
PALETTE = [
    (-1, "#35103b"), (-.5, "#792d55"), (-.1, "#a64c3c"), (0, "#b85b38"),
    (.06, "#cb753c"), (.14, "#dfaa54"), (.22, "#f1d478"), (.30, "#c8dc77"),
    (.38, "#92d873"), (.48, "#52bd62"), (.58, "#218b59"), (.68, "#0b6652"),
    (.80, "#084d4d"), (.90, "#062f3a"), (1, "#031e2b"),
]
FAO = ("FAO. 2025. FAOSTAT, Crops and livestock products. "
       "https://www.fao.org/faostat/en/#data/QCL · CC BY 4.0. "
       "Selected, reshaped and analysed by Olive Atlas. No endorsement implied.")
SENTINEL = ("Contains modified Copernicus Sentinel data 2017–2026. "
            "Sentinel-2 L2A via Element 84 Earth Search. No endorsement implied.")


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def dump(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False,
                               separators=(",", ":")) + "\n", encoding="utf-8")


def number(row, field):
    raw = row.get(field)
    return float(raw) if raw not in (None, "") else None


def annual():
    """Calculate changes without replacing absent country-years with zeros."""
    with gzip.open(DATA / "harvest.csv.gz", "rt", encoding="utf-8", newline="") as src:
        rows = list(csv.DictReader(src))
    table = {(r["iso3"], int(r["year"])): r for r in rows}
    require(len(rows) == len(table) == 2524, "Unexpected annual keys")
    for (iso, year), row in table.items():
        prev = table.get((iso, year-1), {})
        for key in METRICS:
            v = number(row, key)
            before = number(prev, key)
            history = [number(table.get((iso, i), {}), key) for i in range(year-5, year)]
            history = [x for x in history if x is not None]
            row[key+"_prior5_n"] = len(history)
            if len(history) == 5:
                med = statistics.median(history)
                row[key+"_median5"] = med
                if med and v is not None:
                    row[key+"_anomaly_pct"] = 100 * (v-med) / med
            if v is not None and before is not None:
                row[key+"_delta"] = v-before
            world = number(table.get(("WLD", year), {}), key)
            if iso != "WLD" and key != "yield_kg_ha" and v is not None and world:
                row[key+"_share_pct"] = v * 100 / world
        a, b = number(prev, "harvested_ha"), number(row, "harvested_ha")
        if a and b and min(a, b) > 0 and "fruit_t_delta" in row:
            start = number(prev, "fruit_t") / a
            end = number(row, "fruit_t") / b
            row["area_effect_t"] = (b-a) * (start+end) / 2
            row["yield_effect_t"] = (end-start) * (a+b) / 2
            row["attribution_status"] = "reconciled"
    for year in range(1961, 2025):
        reported = [r for (iso, y), r in table.items() if y == year and iso != "WLD"]
        for key in METRICS:
            series = [number(r, key) for r in reported if number(r, key) is not None]
            for r in reported:
                v = number(r, key)
                if v is not None and v > 0 and key != "yield_kg_ha":
                    r[key+"_rank"] = 1 + sum(n > v for n in series)
    keys = sorted(set().union(*(row.keys() for row in rows)))
    return [keys, [[row.get(k) for k in keys] for row in rows]]


def png(path, raw, channels):
    """Write a 100 × 100 greyscale mask or RGBA raster in row-major order."""
    def chunk(tag, b):
        return struct.pack(">I", len(b)) + tag + b + struct.pack(">I", zlib.crc32(tag+b))
    require(len(raw) == channels*10000, "Raster byte count")
    width = 100 * channels
    lines = b"".join(b"\0"+raw[i:i+width] for i in range(0, len(raw), width))
    header = struct.pack(">IIBBBBB", 100, 100, 8, 6 if channels == 4 else 0, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
                     + chunk(b"IDAT", zlib.compress(lines)) + chunk(b"IEND", b""))


def colour(x):
    if x is None:
        return b"\0\0\0\0"
    for (low, a), (high, b) in zip(STOPS, STOPS[1:]):
        if x <= high:
            t = (x-low) / (high-low)
            return bytes(round(i + (j-i) * t) for i, j in zip(a, b)) + b"\xff"
    raise ValueError("Invalid index")


STOPS = [(t, bytes.fromhex(h[1:])) for t, h in PALETTE]


def satellite(out, catalogue):
    scenes, grids, seen = [], {}, set()
    with gzip.open(DATA / "sentinel.bin.gz", "rb") as stream:
        for record in catalogue["scenes"]:
            site, year = record["site_id"], int(record["year"])
            grid = tuple(record[k] for k in ("epsg", "xmin_m", "ymax_m"))
            require(grids.setdefault(site, grid) == grid, "Misaligned comparison")
            require((site, year) not in seen, "Duplicate season")
            seen.add((site, year))
            block = stream.read(72500 if record["photo"] else 42500)
            require(hashlib.sha256(block).hexdigest() == record["sha256"], "Crop mismatch")
            ndvi = values(struct.unpack_from("<10000H", block),
                          struct.unpack_from("<10000H", block, 20000),
                          block[40000:42500], float(record["scale"]), float(record["offset"]))
            usable = [v for v in ndvi if v is not None]
            require(len(usable) == int(record["valid_pixels"]), "Unexpected mask")
            median = statistics.median(usable)
            require(abs(median-float(record["ndvi"])) < 1e-12, "Unexpected median")
            stem = f"{site}-{year}"
            files = dict(ndvi_png=stem+".png", valid_mask_png=stem+"-mask.png",
                         ndvi_float32_le=stem+".f32", true_colour_png=None)
            mask = bytes(255 if v is not None else 0 for v in ndvi)
            png(out/files["valid_mask_png"], mask, 1)
            png(out/files["ndvi_png"], b"".join(map(colour, ndvi)), 4)
            raw = struct.pack("<10000f", *(v if v is not None else -9.0 for v in ndvi))
            (out/files["ndvi_float32_le"]).write_bytes(raw)
            if record["photo"]:
                files["true_colour_png"] = stem+"-colour.png"
                rgb = block[42500:]
                rgba = bytearray(40000)
                for i in range(3):
                    rgba[i::4] = rgb[i::3]
                rgba[3::4] = mask
                png(out/files["true_colour_png"], bytes(rgba), 4)
            scenes.append(dict(csv_fields=record, date=record["acquired_utc"], files=files,
                               grid_comparable_to_previous_year=year > 2018))
        require(not stream.read(1), "Unexpected trailing bytes")
    expected = {(s["site_id"], y) for s in catalogue["sites"] for y in range(2018, 2027)}
    require(seen == expected, "Gaps in the illustrated seasons")
    stops = [dict(ndvi=t, hex=h) for t, h in PALETTE]
    dump(out/"index.json", dict(scenes=scenes, credit=SENTINEL,
                                 ndvi_png=dict(palette_stops=stops)))


def build(out):
    require(not out.exists() or not any(out.iterdir()), "Choose an empty output directory")
    for line in (DATA/"checksums.txt").read_text().splitlines():
        digest, name = line.split("  ")
        require(hashlib.sha256((DATA/name).read_bytes()).hexdigest() == digest, name)
    out.mkdir(parents=True, exist_ok=True)
    (out/"satellite").mkdir()
    catalogue = json.loads((DATA/"catalogue.json").read_bytes())
    satellite(out/"satellite", catalogue)
    geo = json.loads(gzip.decompress((DATA/"countries.json.gz").read_bytes()))
    flags = dict(A="Official figure", E="Estimated value", I="Imputed value",
                 M="Not applicable", X="External figure")
    dump(out/"atlas.json", dict(geo=geo, sites=catalogue["sites"], flags=flags,
                                annual=annual(), credit=FAO))
    for file in ASSETS:
        shutil.copyfile(ROOT/"app"/file, out/file)
    build_field(out)
    shutil.copyfile(ROOT/"SOURCES.md", out/"sources.txt")
    (out/".nojekyll").touch()
    print(f"Built {out.name} with 8 field maps, 416 monthly scenes and {len(catalogue['scenes'])} harvest explorer observations.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT/"dist")
    build(parser.parse_args().out)
