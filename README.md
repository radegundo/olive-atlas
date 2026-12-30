# Olive Atlas

Start over Castilla-La Mancha in February 2024. Press **Compare** and move the divider to June. Where did the landscape turn brown? Select **Change** to see how much the vegetation index moved, then inspect a point on the map.

[Open GitHub Pages](https://radegundo.github.io/olive-atlas/) · [Mobile screenshot](docs/mobile.png) · [Change map](docs/change.png) · [Data and image credits](SOURCES.md)

![Olive Atlas opens on a Sentinel-2 landscape in Castilla-La Mancha with four Spanish sites and the year's greenness profile](docs/field.png)

## From field to market

| View | What to explore |
| --- | --- |
| **Field map** | Eight aligned Sentinel-2 landscapes from February and June 2024. Each covers 16 × 16 km. Inspect a 100 m cell or the outlined one-square-kilometre study plot. |
| **World** | Rotate the globe to compare harvests and annual changes from 1961 to 2024, or switch to mill quotations. The country list includes places beyond the horizon. |
| **Field history** | Compare photographs and vegetation on the same plot across years. Of 428 monthly slots across four sites, 416 have usable imagery and 411 pass the mapped olive screen. |
| **Prices** | Compare producer quotations across 862 calendar weeks. Follow Spanish stocks, production and market exits across 122 months. Missing figures stay blank. |
| **Forecasts** | Replay 8,193 historical estimates across 42 settings. Reveal each outcome and compare the errors against an unchanged price. Input archives can include revisions. |
| **Backtests** | Change holding period, timing and costs in 36 historical US crop fund simulations. The charts sample results quarterly. The funds track corn and soybeans, so they cannot measure returns on olive oil. |
| **Sources** | Check measurement dates, model assumptions, missing observations and data credits. |

The default eight-week weather model for Jaén had a larger average error than an unchanged price. Both fixed US crop rules lost money after costs. These experiments provide historical comparisons only. The site has no order entry, live signals or broker connection.

## Harvest explorer

Select **World → Area, yield & oil** for the original explorer. The old `#explore`, `#satellite`, `#compare` and `#study` links still work, including bookmarked scene comparisons. Select the Olive Atlas wordmark to return to the field map.

[Watch the 18-second tour](docs/walkthrough.webm) · [Mobile satellite comparison](docs/aydin.png)

![Olive harvest heat map for 2024, with figures for Spain and its Mediterranean neighbours](docs/globe.png)

Choose **Fruit**, **Area**, **Yield** or **Oil**, then drag the year slider or press play. The **Heat map** uses [fixed colour bands](app/map-scale.js) for each measure across years. Grey indicates a reported zero. Places without a figure retain the satellite image. Each colour represents a whole country's or territory's figure. The map cannot locate individual groves.

- Hover over a country or label to see its value, source status and recent history. On a touch screen, press and hold, then glide across the globe. Click or tap to select a country.
- Switch to **Annual change** to see gains in green and losses in orange. Figures are differences in the original units. The first comparison is 1962 against 1961. A gap in either year leaves the comparison blank.
- Open **All countries** to sort the full list by name, value or change, including locations on the far side of the globe. **Markers** and **Satellite sites** are also available in the layer menu.
- With keyboard focus on the globe, press `[` or `]` to inspect visible readings, Enter to select one or Escape to dismiss the details. Arrow keys rotate, `+` and `-` zoom, and Home resets the view.

### Two scales of evidence

Spain harvested **3,209,240 more tonnes of olives** in 2024 than in 2023, even as the area harvested fell by 5,430 hectares. Open **Globe → Breakdown** to separate the contributions from area and fruit per hectare.

Near Jaén, the median vegetation index went from 0.125 to 0.180. Open **Field notes** to compare the two observations, then **Satellite** to inspect individual pixels. Soil, light and other plants affect the signal. One square kilometre cannot explain a national harvest.

| Explore | Coverage |
| --- | --- |
| Globe and country comparisons | 2,524 annual records spanning 64 countries or territories and the world series, 1961–2024. Oil ends in 2023. |
| Satellite viewer | 8 landscapes across 9 seasons, 2018–2026. All 72 observations have vegetation maps and 28 include true colour. |
| Change over time | 64 consecutive season pairs plus comparisons across longer intervals on the same grid. |

## Run locally

Use Python 3.11 or newer from the project root. The repository includes the public data and summaries needed to rebuild the site. The build needs no downloads, API keys or extra packages.

```sh
python3 -m unittest discover -s tests -v
python3 -m scripts.build
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost:8000](http://127.0.0.1:8000/). The app fetches local files over HTTP. For a second build, choose a fresh directory with `python3 -m scripts.build --out build-2`. Existing nonempty output directories are protected.

To run the additional map checks, use Node.js 18 or newer. No package install is needed.

```sh
node --test tests/*.test.js
```

## How it works

- **[Field build](scripts/field.py)** checks each landscape against its monthly observation and places the opening map in `index.html`. The other views read a compressed data file. Full-colour monthly images load separately when needed.
- **[Field layers](app/field/atlas.js)** align the two dates and read a 160 × 160 grid per image. The [monthly viewer](app/field/fields.js) uses finer 10 m pixels. The two maps have different spatial footprints.
- **[Historical tests](app/field/replay.js)** use the stored model estimates and the observations available under each delay assumption. [Backtest charts](app/field/trades.js) show the initial value and quarterly snapshots through the final observation. Daily sponsor prices, individual transactions and original report archives are excluded. The build reproduces the published analysis views from these summaries. It cannot independently refit the studies from raw data.
- **[Globe](app/globe.js)** projects a NASA Blue Marble texture onto a sphere with WebGL and a Canvas fallback. Natural Earth outlines provide the heat map and support country selection. The globe reuses projected outlines while you inspect readings or play through the years. The base image stays fixed as you change the year.
- **[Harvests](scripts/build.py)** keeps FAO flags, distinguishes zeros from missing observations and requires all five preceding years for a baseline. Annual change is the change in area times mean implied yield plus the change in implied yield times mean area. The two parts add up to the change in fruit tonnage.
- **[Vegetation](scripts/ndvi.py)** converts red and near-infrared samples to reflectance using each scene’s scale and offset. It retains scene classes 4 and 5, rejects invalid reflectance and computes `(NIR − red) / (NIR + red)` where the denominator is positive.
- **[Comparison](app/sat.js)** uses the common valid footprint for pixel differences. The squares are landscape samples. They can contain several crops, bare ground and built features.

For the harvest explorer, the [catalogue](data/catalogue.json) lists dates, source items, grids and checksums. Decompress `data/sentinel.bin.gz` in catalogue order. Each crop contains two 100 × 100 little-endian unsigned 16-bit bands (red, then near-infrared), a 50 × 50 byte classification grid, then optional 100 × 100 RGB bytes. The build verifies input hashes, aligned grids, valid pixel counts and medians before the site is ready. It reproduces the site from the included crops and annual snapshot. It does not retrieve full satellite tiles.

## Static hosting

The screenshots above show this source revision. GitHub Pages serves the last manually deployed revision. The site uses relative paths and hash navigation so it can live under `/olive-atlas/`. To rehearse that path locally, build with `--out preview/olive-atlas` and serve `preview`.

The [Pages workflow](.github/workflows/pages.yml) tests and builds on pull requests and pushes to `main`. Only a manual run on `main` can deploy the generated site. For an approved release, select GitHub Actions as the Pages source, then run **Check and optionally deploy Olive Atlas** from Actions. [GitHub Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Credits

FAOSTAT, Copernicus, FEGA, NASA, Natural Earth, the European Commission, MAPA and the bundled fonts have separate terms. See [sources and notices](SOURCES.md). No licence for the original application code has been selected.
