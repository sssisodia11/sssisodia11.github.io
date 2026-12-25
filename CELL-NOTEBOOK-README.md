# Cell Notebook

Static pages, no build step. Keep the `cells` and `assets` folders together.

- `cells/index.html`: overview
- `cells/fundamentals.html`: electrode potentials, chemistry, formats
- `cells/metrics.html`: pack and cell calculators
- `cells/library.html`: comparison table, with a page for each cell
- `cells/research.html`: analysis of the 1.5 Ah LFP discharges
- `cells/app.js`: charts and calculators. Published cell values used by the pack calculator are in `CELLS`
- `cells/notebook-data.js`: chart data
- `cells/style.css`: notebook styles, on top of `assets/site.css`

## Adding a cell
Copy a cell page, add a row to the table in `library.html`, and add the cell to `CELLS` in `app.js` and to the list in `metrics.html`. Link the source. Do not copy from datasheets marked confidential.

## Sources
Diffusivity values: LiionDB (MIT licence, copyright 2021 LiionDB). Electrode potentials: PyBaMM parameter sets.
