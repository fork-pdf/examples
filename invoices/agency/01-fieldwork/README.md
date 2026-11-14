# Fieldwork — agency/retainer invoice

**HTML-to-PDF agency invoice template** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../../README.md) · [Invoice examples](../../README.md).

One Nunjucks template and stylesheet rendered through the **ForkPDF API**. The
template computes retainer drawdown, page subtotals, carry-forward rows, and
measured page splits when long descriptions overflow the default layout.

![Fieldwork agency retainer invoice HTML-to-PDF preview](output/fieldwork-standard-preview.png)

## Structure

```text
01-fieldwork/
├── invoice.njk          # the only Nunjucks template
├── styles.css           # merged into the template by the API
├── data.standard.json   # 8 rows, 1 page
├── data.retainer.json   # 13 rows, 2 pages, measured 12 / 1
├── data.long.json       # 30 rows, 3 pages, measured 14 / 15 / 1
├── data.stress.json     # 14 rows, measured 10 / 4 split
├── testcase.js          # one independent layout test + patch
├── render.ts            # typed SDK render script
├── tsconfig.json
├── .env.example
├── fonts/               # Space Grotesk + Inter
└── output/
    ├── fieldwork-standard.pdf
    ├── fieldwork-standard-preview.png
    ├── fieldwork-retainer.pdf
    ├── fieldwork-retainer-page-1.png
    ├── fieldwork-retainer-page-2.png
    ├── fieldwork-long.pdf
    ├── fieldwork-long-page-1.png
    ├── fieldwork-long-page-2.png
    ├── fieldwork-long-page-3.png
    ├── fieldwork-stress.pdf
    ├── fieldwork-stress-page-1.png
    └── fieldwork-stress-page-2.png
```

Only PDFs and previews are kept in `output/`. The API can return `data.pb` for
spatial metadata, but this example discards the temporary file.

## Render

```bash
npm install
cp .env.example .env
# Fill in FORKPDF_API_KEY and FORKPDF_PROJECT_ID, then:
set -a && . ./.env && set +a
npm run render

# Optional type check
npm run check
```

`render.ts` uses the public SDK and hosted API. The CSS is passed separately and
merged into the template before rendering, so Nunjucks works in both files.

## Payloads

| Payload | Rows | Pages | Structure |
|---|---:|---:|---|
| `data.standard.json` | 8 | 1 | 7 time entries + unused retainer balance |
| `data.retainer.json` | 13 | 2 | 12 time entries + balance, 73 of 80 hours |
| `data.long.json` | 30 | 3 | 186 hours, retainer overage, carried/brought forward |
| `data.stress.json` | 14 | 2 | long descriptions, measured page split |

Totals are computed in the template from the entries and the 20% VAT rate:

| Payload | Subtotal | VAT | Total |
|---|---:|---:|---:|
| Standard | £12,000.00 | £2,400.00 | £14,400.00 |
| Retainer | £12,000.00 | £2,400.00 | £14,400.00 |
| Long | £30,110.00 | £6,022.00 | £36,132.00 |
| Stress | £16,160.00 | £3,232.00 | £19,392.00 |

The retainer summary also computes used hours, unused value, and overage value
from the entries.

## Pagination

The template seeds a normal invoice layout from `entries.length`:

- up to 12 entries: one page
- otherwise: 12 on page 1, 14 on continuation pages, and the remainder on the
  final page

The test measures the page chrome from a page that fits on one physical page,
calculates every page capacity, packs all entries by measured row height, and
returns one `pageSizes` patch. Each page is filled as far as the measured row
heights allow; the final page receives the remainder plus totals/payment. The
seed is not the final layout; the test case owns the page plan. Single-page
invoices that fit are already final.

The final splits are measured, not hardcoded:

- standard: `[8]`
- retainer: `[12, 1]`
- long: `[14, 15, 1]`
- stress: `[10, 4]`

A single-pass HTML-to-PDF renderer cannot know which time entries land on which
page, so it cannot calculate carried/brought-forward subtotals. ForkPDF measures
the rendered row geometry and re-renders with the measured split.

Verified edge cases:

- 9 long entries → one probe render when the seed exposes no fitting page, then
  the final measured split
- 50 entries → all 50 rows, filled page by page with the remainder on the last
  page

## Self-healing proof

One independent `testcase.js` is passed to every render. It reads the rendered
geometry, checks page budget, summary placement, and carry rows, and patches only
`pageSizes`:

```js
return {
  reason: 'Calculated all page sizes in one measurement',
  patch: { pageSizes: [10, 4], measurePass: 1 }
};
```

No font size or spacing is reduced. If a one-page seed overflows before a
continuation header exists, the test makes one probe render, then calculates the
final split on the next pass.

Stress result:

```text
stress: 2 attempt(s)
testResults {
  success: true,
  pageBudget: 2,
  pageSizes: [10, 4],
  totalPages: 2,
  lineItems: 14,
  carriedRows: 1,
  broughtRows: 1,
  total_attempts: 2
}
```

The standard and retainer payloads complete in **1 attempt**; long and stress use
one measurement patch (**2 attempts** each).

![Stress page 1](output/fieldwork-stress-page-1.png)

![Stress page 2](output/fieldwork-stress-page-2.png)

## Design behavior

- White page background with no full-page ink coverage.
- Page 1: brand header, invoice meta, Billed to / Project / Retainer summary.
- Pages 2+: short continuation header with the Fieldwork wordmark and tagline.
- Time entries use fixed columns: Date, Team, Work, Hours, Rate, Amount.
- Carried/brought-forward rows are marked with `data-role` for the test case.
- Totals and payment follow the last entry page; the style leaves intentional
  white space rather than filling the page with decoration.
- The invoice uses Space Grotesk for display/labels and Inter for body copy.

## Fonts

Space Grotesk and Inter are bundled under the SIL Open Font License; see
`fonts/OFL-*.txt`. `render.ts` converts both WOFF2 files into data URIs before
passing the CSS to the API.

## License

MIT for the example. Bundled fonts retain their OFL licenses.
