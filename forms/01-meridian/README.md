# Meridian Works — supplier onboarding form

**Fillable HTML-to-PDF form template** built with **Nunjucks** and the [ForkPDF API](https://forkpdf.com).

Part of the [ForkPDF HTML-to-PDF examples](../../README.md) · [Form examples](../README.md).

One Nunjucks template and stylesheet rendered through the **ForkPDF API**. The
render enables `pdfForm`, turning standard HTML controls into fillable AcroForm
fields, while the independent test case returns every field box as geometry.

![Meridian fillable supplier onboarding PDF form](output/meridian-standard-form.png)

## Structure

```text
01-meridian/
├── form.njk                    # the only Nunjucks template
├── styles.css                  # merged into the template by the API
├── data.standard.json          # Sable Supply, UK, draft
├── data.international.json     # Nordwind Components, Germany, submitted
├── data.contractor.json        # Rook Engineering, UK, in review
├── data.extended.json          # Halcyon Industrial, four owners, approved
├── testcase.js                 # layout + field geometry validation
├── render.ts                   # typed SDK render + field-map writer
├── tsconfig.json
├── .env.example
├── fonts/                      # Space Grotesk + Inter
└── output/
    ├── meridian-standard.pdf
    ├── meridian-standard-fields.json
    ├── meridian-international.pdf
    ├── meridian-international-fields.json
    ├── meridian-contractor.pdf
    ├── meridian-contractor-fields.json
    ├── meridian-extended.pdf
    ├── meridian-extended-fields.json
    ├── meridian-standard-form.png
    ├── meridian-standard-ownership.png
    ├── meridian-standard-signature.png
    ├── meridian-international-form.png
    ├── meridian-contractor-banking.png
    └── meridian-extended-ownership.png
```

Only PDFs, field-map JSON, and selected previews are kept in `output/`. No
`spatial` output is requested, so no `data.pb` is created.

## Render

```bash
npm install
cp .env.example .env
# Fill in FORKPDF_API_KEY and FORKPDF_PROJECT_ID, then:
set -a && . ./.env && set +a
npm run render

# Render one payload
npm run render -- standard

# Optional type check
npm run check
```

The render uses:

```ts
pdfForm: true,
targetLang: 'en'
```

## Payloads

| Payload | Supplier | Country | Status | Pages |
|---|---|---|---|---:|
| `data.standard.json` | Sable Supply Ltd | United Kingdom | Draft | 4 |
| `data.international.json` | Nordwind Components GmbH | Germany | Submitted | 4 |
| `data.contractor.json` | Rook Engineering Ltd | United Kingdom | In review | 4 |
| `data.extended.json` | Halcyon Industrial Ltd | United Kingdom | Approved | 4 |

Every PDF is exact A4, tagged, and contains an AcroForm.

## Form fields

The packet contains **73 mapped field boxes**:

- 72 native HTML controls converted to AcroForm fields
- 1 signature overlay box
- 38 required fields

Field types:

| Type | Count |
|---|---:|
| Text | 42 |
| Select | 5 |
| Date | 3 |
| Email | 3 |
| Telephone | 2 |
| URL | 1 |
| Checkbox | 15 |
| Textarea | 1 |
| Signature | 1 |

The signature is intentionally a geometry box rather than a native text field.
An app can overlay a signature image or hand off to a separate signing workflow.
The other controls are editable in any PDF viewer that supports AcroForm.

The 72 AcroForm field names match the corresponding field-map IDs; the mapped
`authorised_signature` entry is the only overlay-only field.

## Field map

Each render writes a JSON manifest next to its PDF, for example
`meridian-standard-fields.json`:

```json
{
  "document": {
    "number": "MER-SUP-2026-041",
    "type": "Supplier Onboarding Form",
    "version": "2.0"
  },
  "sourcePdf": "meridian-standard.pdf",
  "coordinateSystem": "top-left",
  "pageSize": {
    "width": 595.28,
    "height": 841.94,
    "unit": "pt"
  },
  "pageCount": 4,
  "fields": [
    {
      "id": "authorised_signature",
      "type": "signature",
      "page": 4,
      "required": true,
      "box": {
        "x": 47.98,
        "y": 462.63,
        "width": 251.91,
        "height": 65.98
      },
      "normalized": {
        "x": 0.0806,
        "y": 0.5495,
        "width": 0.4232,
        "height": 0.0784
      }
    }
  ]
}
```

### Using the map

- `page` is 1-based and matches the PDF viewer.
- `box` is in PDF points with a top-left origin.
- `normalized` works for scaling an HTML overlay.
- PDF libraries using a bottom-left origin need:

```js
const pdfY = pageSize.height - field.box.y - field.box.height;
```

The field map is useful for:

- placing a signature image over `authorised_signature`;
- highlighting or annotating specific fields in an app;
- validating field positions in a downstream workflow;
- mapping the form to an internal data model.

## Test case

The test case is part of the render, not a separate browser test:

- it confirms the form renders exactly four pages;
- it checks every page has a header and footer;
- it verifies every form control sits inside a `[data-field-id]` wrapper;
- it checks every field box has non-zero size and stays inside the page;
- it rejects duplicate field IDs and overlapping field boxes;
- it verifies the signature is on the final page;
- it returns the field map in `testResults.fieldMap`.

The API limits `testResults` to 8 KB, so the test case returns compact field rows.
`render.ts` expands them into the readable JSON manifest.

The form uses a fixed four-page plan, so this example validates layout rather
than patching page sizes. The measured self-healing examples are in the invoice
and contract families.

## Design behavior

- White pages with deep-teal accents and warm sand panels.
- Fixed four-page packet with shared header/footer.
- Company, address, contact, tax, banking, ownership, insurance, certifications,
  compliance, notes, and signatory sections.
- Native AcroForm text, email, telephone, URL, select, checkbox, and textarea
  fields.
- A dedicated signature overlay box with geometry.
- Internal “Meridian use only” review strip on the final page.

## Fonts

Space Grotesk and Inter are bundled under the SIL Open Font License; see
`fonts/OFL-*.txt`. `render.ts` converts both WOFF2 files into data URIs before
passing the CSS to the API.

## Disclaimer

Meridian Works and the sample suppliers are fictional. The supplier information
is sample data for template demonstration only.

## License

MIT for the example. Bundled fonts retain their OFL licenses.
