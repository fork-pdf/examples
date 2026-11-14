# Ardent Systems — contract packet

**HTML-to-PDF contract packet** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../README.md) · [Contract examples](../README.md).

One Nunjucks template and stylesheet rendered through the **ForkPDF API**. The
template builds the cover, contents, measured body pages, execution page,
schedules, page numbers, and contents targets from the payload.

![Ardent MSA contract HTML-to-PDF example cover](output/ardent-msa-cover.png)

## Structure

```text
01-ardent/
├── contract.njk              # the only Nunjucks template
├── styles.css                # merged into the template by the API
├── data.nda.json             # 27 blocks, 9 sections, no schedules
├── data.msa.json             # 80 blocks, 16 sections, 2 schedules
├── data.sow.json             # 25 blocks, 8 sections, 2 schedules
├── data.stress.json          # 101 blocks, 21 sections, 3 schedules
├── testcase.js               # layout test + field geometry + patch
├── render.ts                 # typed SDK render + field-map writer
├── tsconfig.json
├── .env.example
├── fonts/                    # Source Serif 4 + Inter
└── output/
    ├── ardent-nda.pdf
    ├── ardent-msa.pdf
    ├── ardent-msa-fields.pdf
    ├── ardent-msa-fields.json
    ├── ardent-sow.pdf
    ├── ardent-stress.pdf
    ├── ardent-nda-cover.png
    ├── ardent-msa-cover.png
    ├── ardent-msa-contents.png
    ├── ardent-msa-body.png
    ├── ardent-msa-signature.png
    ├── ardent-msa-schedule.png
    ├── ardent-msa-fields-preview.png
    ├── ardent-sow-cover.png
    ├── ardent-stress-cover.png
    ├── ardent-stress-body.png
    └── ardent-stress-schedule.png
```

Only PDFs, the field-map JSON, and selected previews are kept in `output/`.
The contract render does not request `spatial` output, so no `data.pb` file is
created. Field geometry comes back directly from the test case.

## Render

```bash
npm install
cp .env.example .env
# Fill in FORKPDF_API_KEY and FORKPDF_PROJECT_ID, then:
set -a && . ./.env && set +a
npm run render
npm run fields

# Optional type check
npm run check
```

`render.ts` uses the public SDK and hosted API. The CSS is passed separately and
merged into the HTML before rendering, so Nunjucks works in both files.

## Payloads and measured results

| Payload | Document | Blocks | Body pages | Total pages | Schedules | Final body split |
|---|---|---:|---:|---:|---:|---|
| `data.nda.json` | Mutual NDA | 27 | 2 | 5 | 0 | `[17, 10]` |
| `data.msa.json` | Master Services Agreement | 80 | 5 | 10 | 2 | `[17, 16, 18, 16, 13]` |
| `data.sow.json` | Statement of Work | 25 | 2 | 7 | 2 | `[16, 9]` |
| `data.stress.json` | Long-form MSA | 101 | 6 | 12 | 3 | `[17, 16, 18, 16, 18, 16]` |

Every multi-page payload takes two attempts: a measurement probe with one block
on the first body page, followed by the complete measured body plan. NDA, MSA,
SOW, and stress all finish on the second attempt.

## Page architecture

- **Cover** — document type, parties, effective date, reference, version,
  governing law, and status badge.
- **Contents** — top-level clause list with dotted leaders, page numbers, a
  document-control panel, and execution/schedule entries.
- **Body** — running header, numbered clauses with margin references, initials
  footer, and “Page X of Y”.
- **Execution** — separate signature page for both Parties.
- **Schedules** — services, fees, milestones, or security controls, each starting
  on its own page.

Contents page numbers are recalculated from the final body plan. Schedules and
the execution page are included in the same numbering sequence.

## Self-healing

The first pass seeds one content block on the first body page and four on each
continuation page. That is deliberate: it gives the test a body section that fits
on one physical page without using a multi-page bounding box. `testcase.js`
measures the actual height of every `[data-block]` node and the body area, then
packs all blocks into the fewest pages in one patch.

It enforces:

- no block spanning a page boundary;
- no block overflowing the body area;
- no page ending on an orphaned clause heading;
- every contents entry matching its rendered clause page;
- the execution page directly after the body;
- schedules in sequence and each on a single page;
- initials on every body page;
- rendered page count matching the template plan;
- total pages within the payload budget.

The patch changes only `pageSizes` and `measurePass`; no font, line-height, or
spacing reduction is applied.

```js
return {
  reason: 'Calculated all body page sizes in one measurement',
  patch: { pageSizes: [17, 16, 18, 16, 13], measurePass: 1 }
};
```

## Signature field map for app integration

`npm run fields` renders the MSA with visible placeholder outlines and writes
`output/ardent-msa-fields.json`.

The geometry is produced by the same independent test case that checks the
layout. No `spatial: true`, `data.pb`, or spatial parser is involved. The test
queries the marked fields and returns them in `testResults.fieldMap`:

```json
{
  "document": {
    "number": "ARD-MSA-2026-014",
    "type": "Master Services Agreement"
  },
  "sourcePdf": "ardent-msa.pdf",
  "fieldMapPdf": "ardent-msa-fields.pdf",
  "coordinateSystem": "top-left",
  "pageSize": {
    "width": 595.28,
    "height": 841.94,
    "unit": "pt"
  },
  "pageCount": 10,
  "fields": [
    {
      "id": "provider-signature",
      "type": "signature",
      "signer": "provider",
      "label": "Signature - Ardent Systems Ltd",
      "required": true,
      "page": 8,
      "box": {
        "x": 47.98,
        "y": 317.18,
        "width": 233.16,
        "height": 103.46
      },
      "normalized": {
        "x": 0.0806,
        "y": 0.3767,
        "width": 0.3917,
        "height": 0.1229
      }
    }
  ]
}
```

The MSA map contains 20 fields:

- 2 signature fields;
- 2 date fields;
- 16 initials fields, one pair for each body, execution, and schedule page.

![Ardent field map](output/ardent-msa-fields-preview.png)

### Using the field map

- `page` is 1-based, matching the PDF viewer.
- `box` uses PDF points and a top-left origin.
- `normalized` is suitable for scaling an HTML overlay with the PDF.
- PDF libraries that use a bottom-left origin need:

```js
const pdfY = pageSize.height - field.box.y - field.box.height;
```

The clean `ardent-msa.pdf` is the document to sign. `ardent-msa-fields.pdf` is a
visual field-map aid only. This is placement geometry, not a complete e-signature
workflow: it does not provide identity verification, consent capture, tamper
evidence, or an audit trail.

## Design behavior

- White page background with no full-page ink coverage.
- Oxblood accents, warm stone panels, and hairline rules.
- Source Serif 4 body text with Inter metadata.
- Editorial cover and contents pages.
- Clause references in the left margin.
- Status badges for `Draft`, `For signature`, and `Executed`.
- Initials boxes for both Parties on every body, execution, and schedule page.
- Fixed A4 page shell with explicit page numbering.

## Fonts

Source Serif 4 and Inter are bundled under the SIL Open Font License; see
`fonts/OFL-*.txt`. `render.ts` converts both WOFF2 files into data URIs before
passing the CSS to the API.

## Disclaimer

Ardent Systems and Kestrel Labs are fictional. The contract text is an original
sample for template demonstration only and is not legal advice. Have any real
agreement reviewed by qualified counsel.

## License

MIT for the example. Bundled fonts retain their OFL licenses.
