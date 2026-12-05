# single-plot-lovable

**A simple, easy-to-use web app for plotting tabular data and fitting curves. It runs entirely in your browser — your data is never sent to any server.**

Load a CSV file (or paste data straight from a spreadsheet), pick the columns
and fit a regression in a few clicks. No installation, no account, no setup.
It is generic, so it works with data from any field: biology, chemistry,
pharmaceutics, food science, industrial processes.

🔗 **Try it:** https://scatter-and-sprout.lovable.app

## Privacy

All processing happens in your browser. Your data **never leaves your device**
and is not uploaded anywhere. The app's own fonts are bundled with it, so it
does not load them from an external font service.

## Features

**Reading data**
- `.csv`, `.tsv` and `.txt` files (click or drag and drop), or pasted data
- Automatic detection of the column separator (comma, semicolon, tab or
  space), the decimal separator (`1.5` or `1,5`) and the header, including
  multi-row headers — everything can be corrected manually
- Understands thousands separators (`1.234,5`) and ignores missing values
  (`NA`, `NaN`, `-`, `#N/A`, empty cells…)
- Ignores empty columns and row-number columns

**Plot**
- Points, lines connecting the points, and bars (can be combined)
- Several Y columns on the same plot (Y, Y2, Y3… up to 5), each with its own
  color and fit, or **All columns** to plot every numeric column against X
- Split by a categorical column, with one color and one fit per group (can be
  combined with several Y columns: one series per column and group)
- Choose the color and size of dots, bars, links and curve
- Palettes: Default (16 distinct colors), Soft and High contrast
- Linear or logarithmic scale on each axis
- Zoom, hover tooltips, editable title and axis names
- Adjustable fonts (Arial, Times New Roman, Georgia, Inter, IBM Plex Mono),
  color palettes and line widths
- Number format for the plot and the fit results: decimal point (English) or
  decimal comma (Portuguese)
- PNG and SVG export (SVG is vector, ideal for papers and slides)
- Plot size in the golden ratio by default, or type your own width and height
  (applies to the screen and to the exports)

**Curve fitting**

| Model | Equation |
|---|---|
| Linear | y = a·x + b |
| Polynomial (degree 2 to 6) | y = a₀ + a₁x + … + aₙxⁿ |
| Exponential | y = a·e^(b·x) |
| Power | y = a·x^b |
| Logistic (4 parameters) | y = A + (B − A) / (1 + e^(−k(x − x₀))) |

- Shows the equation, R² and the number of points used, also per group
- Non-linear models are fitted with the Levenberg–Marquardt algorithm,
  with automatic initial guesses
- If a fit does not converge, the app **warns you instead of showing a wrong
  result**

## How to use

1. Click **Upload**, drag a file into the **Drop File Here** area, or use
   **Paste** to paste data from a spreadsheet. To try it out, click
   **Example**.
2. Choose the **X** and **Y** columns.
3. Turn **Bars**, **Dots** and **Link Dots** on or off, and use
   **Curve** to choose a regression model.
4. Fine-tune the rest under **Options**:
   - **Read:** how the file is read (delimiter, decimal separator, header rows)
   - **Labels:** plot title and axis names
   - **Scales:** logarithmic axes and grouping
   - **Style:** font, size, palette, line and bar width, and number format
     (**Graphic Language**)
5. Click **PNG** or **SVG** to download the plot. The **Data** box at the bottom shows
   the table that was read.

## For developers

Built with TypeScript, React, TanStack Start, Vite, Tailwind CSS and Plotly.

Requirements: [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install      # install dependencies
npm run dev      # open at http://localhost:8080
npm test         # run the tests
npm run build    # create the production build
```

The core logic lives in `src/lib/`, separate from the UI:
- `table-parse.ts` — reading data and detecting its format
- `regression.ts` — models and curve fitting

This project was created with [Lovable](https://lovable.dev) and stays in sync
with it.

## License

[MIT](LICENSE) © 2026 Everton Silva
