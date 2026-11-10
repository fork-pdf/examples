# Atelier — freelance/studio invoice

**HTML-to-PDF invoice template** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../../README.md) · [Invoice examples](../../README.md).

One Nunjucks template and stylesheet rendered through the **ForkPDF API**. The
template computes pagination and carry-forward values from the payload, including
a measured page split when long descriptions overflow the default layout. Short,
balanced, stress, and paginated invoices all use the same files.

![Atelier freelance invoice HTML-to-PDF preview](output/atelier-balanced-preview.png)

## Structure

```text
01-atelier/
├── invoice.njk          # the only Nunjucks template
├── styles.css           # merged into the template by the API
├── data.short.json      # 5-row payload
├── data.balanced.json   # 7-row payload
├── data.long.json       # 35-row payload
├── data.stress.json     # 14-row oversized payload with measured pagination
├── testcase.js          # one independent layout test + patch
├── render.ts            # typed SDK render script
├── tsconfig.json
├── .env.example
├── assets/pay-qr.png
├── fonts/               # Fraunces + Inter, injected by render.ts
└── output/
    ├── atelier-short.pdf
    ├── atelier-short-preview.png
    ├── atelier-balanced.pdf
    ├── atelier-balanced-preview.png
    ├── atelier-long.pdf
    ├── atelier-long-page-1.png
    ├── atelier-long-page-2.png
    ├── atelier-long-page-3.png
    ├── atelier-stress.pdf
    ├── atelier-stress-page-1.png
    └── atelier-stress-page-2.png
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

`render.ts` uses the public SDK and hosted API:

```ts
import fs from 'node:fs';
import path from 'node:path';
import { ForkPDFClient } from 'forkpdf';

const client = new ForkPDFClient(
  process.env.FORKPDF_API_KEY!,
  process.env.FORKPDF_PROJECT_ID!
);

const testCase = fs.readFileSync(path.join(__dirname, 'testcase.js'), 'utf8');
const payload = { ...data, qrDataUri };
const css =
  fontFaces() + fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');

const result = await client.generate({
  htmlContent: template,
  css,
  data: payload,
  format: 'A4',
  preferCSSPageSize: true,
  waitUntil: 'load',
  timeout: 30000,
  spatial: true,
  unzip: true,
  outputDir: tempDir,
  testCase
});
```

The API merges `css` into `htmlContent` before rendering, so Nunjucks syntax works
in both `invoice.njk` and `styles.css`. See `render.ts` for the complete payload
and file handling.

The script uses a temporary `outputDir` for the spatial response, moves only
`document.pdf` into `output/`, and discards `data.pb`. The preview PNGs are
committed for the README; `render.ts` produces the PDFs only.

## Template defaults

The client sends business data. The initial page seed is computed from the item
count, so every item is always rendered:

- up to 12 items: one page
- otherwise: 12 on page 1, 15 on continuation pages, and the remainder on the
  final page

The seed always covers every item; a 50-item render uses `[12, 15, 15, 8]` and
produces 4 pages with all 50 line items. Every multi-page render is measured. If
the measured split would add a page while the probe already fits, the probe is
kept; otherwise the measured split is patched.

If a single-page seed overflows, the test first forces a two-page probe so the
continuation header is rendered, then measures the exact split. Verified with a
9-item long-description invoice: 2 attempts, final `[5, 4]`.

The self-healing patch can replace the seed at runtime:

```njk
{% set pageSizes = pageSizes | default([]) %}
{# seed: [12], then 15 per continuation page, then the remainder #}
{% set pageBudget = pageBudget | default(totalPages) %}
```

`measurePass` starts at `0` and is patched alongside `pageSizes`, so the test can
remeasure once before giving up.

The template slices `items`, calculates each page subtotal, and formats carried
and brought-forward totals with `toLocaleString`. The long and stress payloads
therefore need no precomputed `pages` array; the stress test patches `pageSizes`
after measuring row heights.

## Payloads

All payloads use the same template and table structure. Each line item carries
`amountValue` for carry-forward subtotals.

| Payload | Rows | Pages | Structure |
|---|---:|---:|---|
| `data.short.json` | 5 | 1 | full header + Billed to / Project |
| `data.balanced.json` | 7 | 1 | full header + Billed to / Project |
| `data.long.json` | 35 | 3 | 12 / 14 / 9 rows, measured, carried/brought forward |
| `data.stress.json` | 14 | 2 | long descriptions; measured 8 / 6 split |

## Why this needs ForkPDF

A standard single-pass HTML-to-PDF renderer decides page breaks after the
template has already run. It cannot know which line items landed on page 1, so
it cannot print an accurate page-1 carried-forward subtotal and a page-2
brought-forward subtotal. CSS `break-inside: avoid` can keep the totals block
together, but it often pushes the whole block to an orphan page.

ForkPDF returns spatial geometry after rendering. `testcase.js` measures actual
row heights, calculates page capacities, patches `pageSizes`, and the engine
re-renders in-flight. Nunjucks then recalculates each page’s subtotal and carry
rows from the new slices.

## Self-healing proof

One independent `testcase.js` is passed to every render. It is not generated per
variant and hardcodes no row or page counts. It reads the page budget and page
sizes from the rendered page and checks:

- the invoice stays within its page budget
- totals, payment, and footer share the last line item's page
- each carried-forward row continues on the next page as brought forward

The test uses measured pagination only. It does not reduce font size or table
spacing. First it measures the rendered spatial geometry and returns a page
split:

```js
return {
  reason: 'Content overflowed; applying measured page split',
  patch: { pageSizes: [9, 5] }
};
```

If the revised layout still overflows, the test remeasures once from that layout
and returns a revised split:

```js
return {
  reason: 'Measured split still overflowed; applying revised page split',
  patch: { pageSizes: [8, 6] }
};
```

The measurement uses:

- `tr.item-row` height in PDF points
- the continuation-page body height
- the summary block height
- brought/carried row heights
- header and project block heights

It partitions rows into non-empty pages, applies a safety margin, and returns the
first valid split. The template then re-slices `items` and recalculates the
carries.

The stress payload has 14 rows with long project and item descriptions. The
default count split overflows, the first measured split still overflows, and the
revised split passes on the third attempt:

```text
stress: 3 attempt(s)
testResults {
  success: true,
  pageBudget: 2,
  pageSizes: [8, 6],
  totalPages: 2,
  lineItems: 14,
  carriedRows: 1,
  broughtRows: 1,
  total_attempts: 3
}
```

No font size or table spacing is reduced. Carry-forward pagination handles the
overflow, so the stress typography matches the other three payloads.

Short and balanced complete in **1 attempt**. Long and stress use the measured
second pass (**2 and 3 attempts**). The long payload's measured split is
12 / 14 / 9. This is the real Tier-1 self-healing loop:
measured pagination only, with no fixed row counts.

![Stress page 1](output/atelier-stress-page-1.png)

![Stress page 2](output/atelier-stress-page-2.png)

Stress carry-forward: **£18,740.00** on page 1, final subtotal
**£26,750.00**, total **£32,100.00**.

Carry-forward values for the long payload:

| Page | Rows | Brought forward | Carried forward |
|---|---:|---:|---:|
| 1 | 12 | — | £39,010.00 |
| 2 | 14 | £39,010.00 | £112,140.00 |
| 3 | 9 | £112,140.00 | — |

Final subtotal: **£172,250.00**.

## Design behavior

- White page background with no full-page ink coverage.
- The parties/project intro is a fixed 32 mm slot in this editorial layout. The
  agency example uses an auto-growing intro for longer project descriptions.
- Page 1: full header and Billed to / Project block.
- Pages 2–3: short 16 mm continuation header with the full logo lockup
  (mark + wordmark + tagline). The client/project block is not repeated.
- Table columns are identical on every page: `20 / 108.4 / 125.4 / 152.6 mm`.
- Row height is consistent within a render: `13.55 mm`.
- Vertical table start is `91 mm` on page 1 and `41 mm` on pages 2–3. This is
  intentional: syncing the vertical start requires extra header content, so the
  short continuation header keeps the pages clean instead.
- Carry rows are marked with `data-role="carried-forward"` and
  `data-role="brought-forward"` for the API `testCase`.
- Payment, QR, summary, and footer geometry are fixed.

## Fonts and images

`render.ts` prepends the bundled Fraunces/Inter WOFF2 `@font-face` rules to
`styles.css` and passes the combined CSS to the API. The payment QR is passed as
a data URI. That keeps the example self-contained and avoids remote requests or
broken relative URLs.

The generated PDFs are tagged by Chromium; this is not a PDF/UA claim.

## License

MIT for the example. Fraunces and Inter are bundled under the SIL Open Font
License; see `fonts/OFL-*.txt`.
