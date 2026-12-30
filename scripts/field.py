"""Build the field map and research views from the public observation snapshot."""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import shutil
import struct

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app" / "field"
DATA = ROOT / "data" / "field"
MODULES = ("main", "charts", "markets", "fields", "atlas", "world", "replay",
           "trades", "evidence", "start")
STYLES = ("style", "maps", "research", "responsive")
COUNTS = dict(annual=2524, prices=862, weather=26172, scenes=428,
              supply=122, traces=8193, features=1584)
SITES = {"ESP-COR", "ESP-CRE", "ESP-EXT", "ESP-JAE"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def read_snapshot():
    with gzip.open(DATA / "observations.json.gz") as stream:
        obs = json.load(stream)
    require(set(obs["grids"]) == set(COUNTS), "Unexpected observation table")
    for table, count in COUNTS.items():
        headers, rows = obs["grids"][table]
        require(len(rows) == count and len(set(headers)) == len(headers)
                and all(len(row) == len(headers) for row in rows), table)
    require(set(obs["rgb"]) == set(obs["fields"]) == SITES, "Field sites")
    return obs


def landscapes(obs, target):
    """Match the two large windows per site to the monthly 1 km observations."""
    with gzip.open(DATA / "windows.json.gz") as stream:
        maps = json.load(stream)
    columns, rows = obs["grids"]["scenes"]
    keys = "site period scene observation landscape_ndvi landscape_coverage ndvi mapped olive_pixels".split()
    opening = [{k: row[columns.index(k)] for k in keys}
               for row in rows if row[columns.index("period")].startswith("2024-")]
    lookup = {r["site"] + "-" + r["period"]: r for r in opening}
    require(len(lookup) == len(opening) == 48, "Field calendar")
    for site in SITES:
        pair = [maps[site + "-2024-" + m] for m in ("02", "06")]
        for prop in ("xmin", "ymax", "projection", "step", "size", "left", "top"):
            require(pair[0][prop] == pair[1][prop], f"{site} alignment: {prop}")
    require(len(maps) == 8, "Unexpected landscape")
    for code, window in maps.items():
        scene = lookup[code]
        require(window["id"] == scene["scene"] and window["date"] == scene["observation"]
                and abs(window["plot"] - scene["landscape_ndvi"]) < 1e-6, code)
        grid = base64.b64decode(window["grid"], validate=True)
        require(len(grid) == 160 * 160 * 2 and
                hashlib.sha256(grid).hexdigest() == window["grid_sha256"], code)
        source = DATA / (code + ".webp")
        require(hashlib.sha256(source.read_bytes()).hexdigest() == window["webp_sha256"], code)
        shutil.copyfile(source, target / source.name)
        window["picture"] = "field/" + source.name
    return dict(maps=maps, opening=opening, spain=obs["geo"]["ESP"])


def split_images(obs, target):
    """Serve monthly images separately so map visitors need not fetch the whole archive."""
    directory = target / "scenes"
    directory.mkdir()
    count = 0
    for site, months in obs["rgb"].items():
        require(months.keys() == obs["fields"][site]["layers"].keys(), site)
        for period, encoded in months.items():
            require(re.fullmatch(r"20\d\d-(?:0[1-9]|1[0-2])", period), "Invalid scene date")
            image = base64.b64decode(encoded, validate=True)
            require(image.startswith(b"\x89PNG\r\n\x1a\n")
                    and struct.unpack(">II", image[16:24]) == (100, 100), site + period)
            name = site + "-" + period + ".png"
            (directory / name).write_bytes(image)
            months[period] = "field/scenes/" + name
            count += 1
    require(count == 416, "Monthly scenes")


def build_field(out):
    target = out / "field"
    target.mkdir()
    obs = read_snapshot()
    context = landscapes(obs, target)
    split_images(obs, target)
    # A binary extension prevents static hosts from treating .gz as HTTP content encoding.
    (target / "observations.bin").write_bytes(
        gzip.compress(encode(obs).encode(), compresslevel=7, mtime=0))
    context["fonts"] = {
        face: (base / (face + "-LICENSE.txt")).read_text(encoding="utf-8")
        for face, base in (("plex-sans", APP), ("plex-mono", APP), ("newsreader", APP.parent))
    }
    for file in ("branch.svg", "links.js", "globe.js", "plex-sans-LICENSE.txt", "plex-mono-LICENSE.txt"):
        shutil.copyfile(APP / file, target / file)
    fonts = []
    for family, slug, weights in (("IBM Plex Sans", "sans", (300, 400, 500, 600)),
                                  ("IBM Plex Mono", "mono", (400,)),
                                  ("Newsreader", "newsreader", ("200 800",))):
        for weight in weights:
            src = "../newsreader.woff2"
            if slug != "newsreader":
                src = f"{slug}-{weight}.woff2"
                shutil.copyfile(APP / src, target / src)
            fonts.append(f'@font-face{{font-family:"{family}";font-weight:{weight};'
                         f'font-display:swap;src:url("{src}") format("woff2")}}')
    styles = fonts + [(APP / (k + ".css")).read_text(encoding="utf-8") for k in STYLES]
    (target / "site.css").write_text("\n".join(styles), encoding="utf-8")
    scripts = [(APP / (k + ".js")).read_text(encoding="utf-8") for k in MODULES]
    (target / "site.js").write_text("\n;\n".join(scripts), encoding="utf-8")
    template = (APP / "index.html").read_text(encoding="utf-8")
    require(template.count("@@LANDSCAPES@@") == 1, "Missing field map container")
    page = template.replace("@@LANDSCAPES@@", encode(context).replace("<", r"\u003c"))
    (out / "index.html").write_text(page, encoding="utf-8")
