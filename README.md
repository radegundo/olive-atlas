# Olive Atlas

**Can you see a harvest from space?** Turn the globe to Spain, trace its 2024 harvest rebound, then slide between two June satellite images of the same square kilometre near Jaén.

[Watch the 14-second tour](docs/walkthrough.webm) · [See the mobile view](docs/aydin.png) · [Data and image credits](SOURCES.md)

![The olive harvest explorer showing Spain and the interactive globe](docs/globe.png)

## Two scales of evidence

Spain harvested **3,209,240 more tonnes of olives** in 2024 than in 2023, even as the area harvested fell by 5,430 hectares. Open **Globe → Breakdown** to separate the contributions from area and fruit per hectare.

Near Jaén, the median vegetation index went from 0.125 to 0.180. Open **Field notes** to compare the two observations, then **Satellite** to inspect individual pixels. Soil, light and other plants affect the signal. One square kilometre cannot explain a national harvest.

| Explore | Coverage |
| --- | --- |
| Globe and country comparisons | 2,524 annual records spanning 64 countries or territories and the world series, 1961–2024. Oil ends in 2023. |
| Satellite viewer | 8 landscapes across 9 seasons, 2018–2026. All 72 observations have vegetation maps and 28 include true colour. |
| Change over time | 64 consecutive season pairs plus comparisons across longer intervals on the same grid. |

## Run locally

Use Python 3.11 or newer from the project root. All inputs are included. The build needs no downloads, API keys or extra packages.

```sh
python3 -m unittest discover -s tests -v
python3 -m scripts.build
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost:8000](http://127.0.0.1:8000/). The app fetches local files over HTTP. For a second build, choose a fresh directory with `python3 -m scripts.build --out build-2`. Existing nonempty output directories are protected.

## How it works

- **[Globe](app/globe.js)** projects a NASA Blue Marble texture onto a sphere with WebGL and a Canvas fallback. Natural Earth outlines support country selection. The base image stays fixed as you change the year.
- **[Harvests](scripts/build.py)** keeps FAO flags, distinguishes zeros from missing observations and requires all five preceding years for a baseline. Annual change is the change in area times mean implied yield plus the change in implied yield times mean area. The two parts add up to the change in fruit tonnage.
- **[Vegetation](scripts/ndvi.py)** converts red and near-infrared samples to reflectance using each scene’s scale and offset. It retains scene classes 4 and 5, rejects invalid reflectance and computes `(NIR − red) / (NIR + red)` where the denominator is positive.
- **[Comparison](app/sat.js)** uses the common valid footprint for pixel differences. The squares are landscape samples. They can contain several crops, bare ground and built features.

The [catalogue](data/catalogue.json) lists dates, source items, grids and checksums. Decompress `data/sentinel.bin.gz` in catalogue order. Each crop contains two 100 × 100 little-endian unsigned 16-bit bands (red, then near-infrared), a 50 × 50 byte classification grid, then optional 100 × 100 RGB bytes. The build verifies input hashes, aligned grids, valid pixel counts and medians before the site is ready. It reproduces the site from the included crops and annual snapshot. It does not retrieve full satellite tiles.

## Static hosting

The site uses relative paths and hash navigation so it can live under `/olive-atlas/`. To rehearse that path locally, build with `--out preview/olive-atlas` and serve `preview`.

The [Pages workflow](.github/workflows/pages.yml) tests and builds on pull requests and pushes to `main`. Only a manual run on `main` can deploy the generated site. For an approved release, select GitHub Actions as the Pages source, then run **Check and optionally deploy Olive Atlas** from Actions. [GitHub Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Credits

FAOSTAT harvest data, modified Copernicus Sentinel data, NASA imagery, Natural Earth geometry and the bundled fonts have their own terms. See [sources and notices](SOURCES.md). No licence for the original application code has been selected.
