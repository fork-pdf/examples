# Northstar Cloud — SaaS subscription invoice

**HTML-to-PDF SaaS invoice template** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../../README.md) · [Invoice examples](../../README.md).

One Nunjucks template and stylesheet rendered through the **ForkPDF API**. The
template computes subscription, usage, credit, tax, pagination, and carry-forward
totals from the payload.

![Northstar SaaS subscription invoice HTML-to-PDF preview](output/northstar-subscription-preview.png)

## Structure

```text
01-northstar/
├── invoice.njk               # the only Nunjucks template
├── styles.css                # merged into the template by the API
├── data.subscription.json    # 8 rows, 1 page, paid
├── data.annual.json          # 16 rows, 2 pages, due
├── data.usage.json           # 32 rows, 3 pages, overdue
├── data.stress.json          # 14 rows, 2 pages, measured split
├── testcase.js               # one independent layout test + patch
├── render.ts                 # typed SDK render script
├── tsconfig.json
├── .env.example
├── fonts/                    # Space Grotesk + Inter
└── output/
    ├── northstar-subscription.pdf
    ├── northstar-subscription-preview.png
    ├── northstar-annual.pdf
    ├── northstar-annual-page-1.png
    ├── northstar-annual-page-2.png
    ├── northstar-usage.pdf
    ├── northstar-usage-page-1.png
    ├── northstar-usage-page-2.png
    ├── northstar-usage-page-3.png
    ├── northstar-stress.pdf
    ├── northstar-stress-page-1.png
    └── northstar-stress-page-2.png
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
| `data.subscription.json` | 8 | 1 | Scale monthly, 48 seats, paid |
| `data.annual.json` | 16 | 2 | Scale Annual, proration, credits, due |
| `data.usage.json` | 32 | 3 | Scale monthly, metered usage, overdue |
| `data.stress.json` | 14 | 2 | long usage descriptions, measured split |

Totals are computed in the template from line items and the 20% VAT rate:

| Payload | Subtotal | VAT | Total |
|---|---:|---:|---:|
| Subscription | £1,589.00 | £317.80 | £1,906.80 |
| Annual | £15,190.00 | £3,038.00 | £18,228.00 |
| Usage | £2,030.00 | £406.00 | £2,436.00 |
| Stress | £1,507.60 | £301.52 | £1,809.12 |

## Pagination

The template seeds a normal invoice layout from `items.length`:

- up to 12 items: one page
- otherwise: 12 on page 1, 14 on continuation pages, and the remainder on the
  final page

The test measures the page chrome from a page that fits on one physical page,
calculates every page capacity, packs all items by measured row height, and
patches `pageSizes` once. Each page is filled as far as the measured row heights
allow; the final page receives the remainder plus totals/payment. The seed is not
the final layout; the test case owns the page plan.

Measured results:

- subscription: 1 attempt, `[8]`
- annual: 2 attempts, `[14, 2]`
- usage: 2 attempts, `[14, 17, 1]`
- stress: 2 attempts, `[11, 3]`

## Self-healing

The test case checks page budget, summary placement, and carry rows. It patches
only `pageSizes`; no font or spacing reduction is applied.

```js
return {
  reason: 'Calculated all page sizes in one measurement',
  patch: { pageSizes: [11, 3], measurePass: 1 }
};
```

The final render is the single measured patch for multi-page invoices.

## Design behavior

- White page background with no full-page ink coverage.
- Navy ink with electric-blue accents and pale status badges.
- Page 1: brand header, subscription status, billed-to / plan / period / amount due.
- Pages 2+: continuation header with brand wordmark and tagline.
- Table columns: Type, Description, Qty, Unit, Unit price, Amount.
- Credits are negative line items and reduce the subtotal.
- Subscription and usage summaries are computed from line items.
- Payment details include bank transfer and a pay-online URL.

## Fonts

Space Grotesk and Inter are bundled under the SIL Open Font License; see
`fonts/OFL-*.txt`. `render.ts` converts both WOFF2 files into data URIs before
passing the CSS to the API.

## License

MIT for the example. Bundled fonts retain their OFL licenses.
