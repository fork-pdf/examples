# Ironline Construction — progress-billing application

**HTML-to-PDF construction invoice template** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../../README.md) · [Invoice examples](../../README.md).

One Nunjucks template and stylesheet rendered through the **ForkPDF API**. The
template computes contract sums, change orders, completed work, retainage,
previous payments, VAT, pagination, and carry-forward totals from the payload.

![Ironline construction progress invoice HTML-to-PDF preview](output/ironline-progress-1-preview.png)

## Structure

```text
01-ironline/
├── invoice.njk               # the only Nunjucks template
├── styles.css                # merged into the template by the API
├── data.progress-1.json      # 8 rows, first draw, 1 page
├── data.progress-2.json      # 16 rows, previous payments, 2 pages
├── data.change-order.json    # 18 rows, revised contract sum, 2 pages
├── data.stress.json          # 14 long scope rows, 2 pages
├── testcase.js               # one independent layout test + patch
├── render.ts                 # typed SDK render script
├── tsconfig.json
├── .env.example
├── fonts/                    # Space Grotesk + Inter
└── output/
    ├── ironline-progress-1.pdf
    ├── ironline-progress-1-preview.png
    ├── ironline-progress-2.pdf
    ├── ironline-progress-2-page-1.png
    ├── ironline-progress-2-page-2.png
    ├── ironline-change-order.pdf
    ├── ironline-change-order-page-1.png
    ├── ironline-change-order-page-2.png
    ├── ironline-stress.pdf
    ├── ironline-stress-page-1.png
    └── ironline-stress-page-2.png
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
merged into the HTML before rendering, so Nunjucks works in both files.

## Payloads

| Payload | Rows | Pages | Scenario |
|---|---:|---:|---|
| `data.progress-1.json` | 8 | 1 | First draw, no previous payments |
| `data.progress-2.json` | 16 | 2 | Second draw with previous payments and retainage |
| `data.change-order.json` | 18 | 2 | Approved change order and revised contract sum |
| `data.stress.json` | 14 | 2 | Long scope descriptions, measured split |

The template computes the payment summary from the schedule of values and the
contract terms:

- contract sum to date = original sum + approved change orders
- total completed = previous completed + this period
- retainage = total completed × 5%
- current payment due = total completed − retainage − previous payments
- VAT = current payment due × 20%
- total due = current payment due + VAT

| Payload | Scheduled | Completed | Retainage | Previous | Current due | VAT | Total due |
|---|---:|---:|---:|---:|---:|---:|---:|
| Progress 1 | £842,000.00 | £148,000.00 | £7,400.00 | £0.00 | £140,600.00 | £28,120.00 | £168,720.00 |
| Progress 2 | £842,000.00 | £592,000.00 | £29,600.00 | £276,400.00 | £286,000.00 | £57,200.00 | £343,200.00 |
| Change order | £860,650.00 | £610,650.00 | £30,532.50 | £276,400.00 | £303,717.50 | £60,743.50 | £364,461.00 |
| Stress | £778,000.00 | £576,000.00 | £28,800.00 | £220,000.00 | £327,200.00 | £65,440.00 | £392,640.00 |

## Pagination

The template seeds a normal invoice layout from `items.length`:

- up to 10 items: one page
- otherwise: 10 on page 1, 12 on continuation pages, and the remainder on the
  final page

The test measures the page chrome from a page that fits on one physical page,
calculates every page capacity, packs all items by measured row height, and
patches `pageSizes` once. Each page is filled as far as the measured row heights
allow; the final page receives the remainder plus totals and approval. The seed
is not the final layout; the test case owns the page plan.

Measured results:

- progress-1: 1 attempt, `[8]`, no measurement pass
- progress-2: 2 attempts, `[15, 1]`
- change-order: 2 attempts, `[17, 1]`
- stress: 2 attempts, `[13, 1]`

Carry-forward values follow the visible rows:

| Payload | Carried forward after page 1 | Brought forward on page 2 |
|---|---:|---:|
| Progress 2 | £580,000.00 | £580,000.00 |
| Change order | £601,000.00 | £601,000.00 |
| Stress | £568,000.00 | £568,000.00 |

## Self-healing

The test case checks page budget, summary placement, carry rows, and the
carried/brought-forward continuity. It patches only `pageSizes` and `measurePass`;
no font, padding, or density reduction is applied.

```js
return {
  reason: 'Calculated all page sizes in one measurement',
  patch: { pageSizes: [13, 1], measurePass: 1 }
};
```

The final render is the single measured patch for multi-page invoices.

## Design behavior

- White page background with no full-page ink coverage.
- Graphite ink with safety-amber rules, hazard-stripe brand marker, and a
  pale-steel contract panel.
- Page 1: contractor header, project / owner / contractor / architect summary,
  contract statistics, and certification note.
- Pages 2+: continuation header with the Ironline wordmark.
- Schedule of values columns: Item, Description, Scheduled, Previous, This
  period, Total, %.
- Inline percentage completion is calculated per item from scheduled value.
- Status badge supports Submitted and Approved.
- Totals and the remittance/certification block stay together on the last page.
- Bank-transfer remittance and contractor / owner / architect signature lines.

## Fonts

Space Grotesk and Inter are bundled under the SIL Open Font License; see
`fonts/OFL-*.txt`. `render.ts` converts both WOFF2 files into data URIs before
passing the CSS to the API.

## License

MIT for the example. Bundled fonts retain their OFL licenses.
