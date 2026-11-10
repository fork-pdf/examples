# Aurora Grid — Annual Review 2026

**Accessible HTML-to-PDF report template with PDF/A-4 and PDF/UA-2** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../README.md) · [Report examples](../README.md).

One Nunjucks template rendered through the **ForkPDF API** as a ten-page,
PDF/A-4 and PDF/UA-2 annual review. The report combines narrative, KPI cards,
four locally generated SVG charts, a table of contents, fifteen tagged tables,
and an appendix.

![Aurora accessible PDF/A-4 and PDF/UA-2 annual report](output/aurora-annual-cover.png)

## Structure

```text
01-aurora/
├── report.njk                     # the only Nunjucks template
├── styles.css                     # merged into the template by the API
├── charts.ts                      # local SVG chart generators
├── data.annual.json
├── data.quarterly.json
├── data.investor.json
├── data.stress.json
├── testcase.js                    # TOC, chart, table, and page checks
├── render.ts                      # typed SDK render + report-map writer
├── tsconfig.json
├── .env.example
├── fonts/                         # Source Serif 4 + Inter
└── output/
    ├── aurora-annual-review.pdf
    ├── aurora-annual-review-report.json
    ├── aurora-quarterly-board.pdf
    ├── aurora-quarterly-board-report.json
    ├── aurora-investor-update.pdf
    ├── aurora-investor-update-report.json
    ├── aurora-stress.pdf
    ├── aurora-stress-report.json
    ├── aurora-annual-cover.png
    ├── aurora-annual-contents.png
    ├── aurora-annual-executive.png
    ├── aurora-annual-financial.png
    ├── aurora-annual-segments.png
    ├── aurora-annual-risk.png
    ├── aurora-annual-appendix.png
    ├── aurora-quarterly-cover.png
    ├── aurora-investor-cover.png
    └── aurora-stress-cover.png
```

Only PDFs, report-map JSON, and selected previews are kept in `output/`. No
`spatial` output is requested, so no `data.pb` is created.

## Render

```bash
npm install
cp .env.example .env
# Fill in FORKPDF_API_KEY and FORKPDF_PROJECT_ID, then:
set -a && . ./.env && set +a
npm run render

# Render one payload
npm run render -- annual

# Optional type check
npm run check
```

The render requests:

```ts
compliance: {
  pdfA: '4',
  pdfUa: 2
},
targetLang: 'en'
```

## Compliance

Verified output for every payload:

- **PDF/A-4**
- **PDF/UA-2**
- PDF version **2.0**
- Tagged: **yes**
- Font embedding: **verified**
- XMP includes `pdfaid:part="4"` and `pdfuaid:part="2"`
- API compliance status: `pdfA: stable`, `pdfUa: experimental`

PDF/UA generation is currently experimental in ForkPDF. The output is
machine-validated and has representative NVDA + Edge testing. Treat this as a
strong accessibility example, not a formal certification claim.

The template uses semantic headings, table captions, scoped headers, chart alt
text, and explicit numbered list markers so the PDF/UA conversion does not leave
unmapped generated content.

## Payloads

| Payload | Document | Status | Pages | Charts | Tables |
|---|---|---|---:|---:|---:|
| `data.annual.json` | Annual Review 2026 | Published | 10 | 4 | 15 |
| `data.quarterly.json` | Q3 2026 Board Report | Board draft | 10 | 4 | 15 |
| `data.investor.json` | Investor Update 2026 | Published | 10 | 4 | 15 |
| `data.stress.json` | Annual Review 2026 — Extended | Board draft | 10 | 4 | 15 |

All four render in one attempt.

## Page architecture

1. Cover — title, headline, revenue-mix chart, key figures, report metadata.
2. Contents — eight section targets, document control, key figures, reader guide.
3. Executive summary — KPI cards, narrative, CEO quote, priorities, board recommendation, scorecard.
4. Financial performance — revenue chart, commentary, financial highlights, quarterly table, cash summary.
5. Margin and cost — margin chart, commentary, margin summary, margin bridge.
6. Segment performance — revenue-mix donut, legend, segment table, segment-growth chart, mix-shift callout.
7. Operational review — operational cards, narrative, performance table, delivery pipeline, focus callout.
8. Risk and governance — principal risk register, risk movement, oversight and appetite panels.
9. Outlook — target cards, priorities, capital allocation, medium-term framework, scenarios.
10. Appendix — five-year summary, reporting basis, document details, alternative measures, financial calendar.

## Charts

Charts are generated locally in `charts.ts` as SVG data URIs:

- revenue bar chart;
- adjusted EBITDA margin line chart;
- segment revenue-mix donut;
- segment revenue-growth bar chart.

No external chart service or remote image is used. The test case checks that all
four chart images report as loaded and stay inside their chart figures.

## Report map

Each PDF has a JSON companion, for example `aurora-annual-review-report.json`:

```json
{
  "document": {
    "number": "AUR-AR-2026",
    "title": "Annual Review 2026",
    "period": "FY2026"
  },
  "sourcePdf": "aurora-annual-review.pdf",
  "coordinateSystem": "top-left",
  "unit": "pt",
  "pageSize": {
    "width": 595.28,
    "height": 841.94
  },
  "pageCount": 10,
  "sections": [
    {
      "id": "executive",
      "page": 3
    }
  ],
  "charts": [
    {
      "id": "revenue",
      "page": 4,
      "loaded": true,
      "box": {
        "x": 47.98,
        "y": 142.5,
        "width": 499.31,
        "height": 215.92
      }
    }
  ],
  "tables": [
    {
      "id": "financial-highlights",
      "page": 4
    }
  ]
}
```

The report map covers section start pages, chart frames, and all tagged tables.

## Test case

The test verifies:

- exactly ten pages;
- eight TOC targets matching the rendered section pages;
- running header on contents and all eight sections;
- footer on every page;
- A4 page size;
- four chart figures with loaded images inside their figure bounds;
- every table stays on one page;
- report-map geometry is returned in `testResults.reportMap`.

## Design behavior

- Forest-green and copper palette with warm white pages.
- Source Serif 4 display and body typography with Inter tables and metadata.
- KPI cards, pull quote, board recommendation, chart figures, risk panels, and appendices.
- White pages with no full-page ink coverage.
- Fixed ten-page architecture; no density reduction.

## Fonts

Source Serif 4 and Inter are bundled under the SIL Open Font License; see
`fonts/OFL-*.txt`. `render.ts` converts both WOFF2 files into data URIs before
passing the CSS to the API.

## Disclaimer

Aurora Grid plc is fictional. The financial and operational data is sample data
for template demonstration only and is not investment advice.

## License

MIT for the example. Bundled fonts retain their OFL licenses.
