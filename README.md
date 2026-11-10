# ForkPDF HTML-to-PDF examples

Production-ready HTML-to-PDF examples built with **Nunjucks** and the
[ForkPDF API](https://forkpdf.com). The collection covers invoice templates,
contract packets, fillable PDF forms, shipping labels, and accessible
**PDF/A-4 + PDF/UA-2** annual reports.

**Nunjucks · PDF geometry · AcroForm · PDF/A-4 · PDF/UA-2 · Code 128 · self-healing layout tests**

[Examples](#examples) · [Why these examples are different](#why-these-examples-are-different) · [Design principles](#design-principles) · [Quick start](#quick-start) · [Repository checks](#repository-checks) · [Compliance](#compliance-and-output) · [Repository layout](#repository-layout)

## Examples

| Document | Example | What it demonstrates |
|---|---|---|
| Freelance invoice | [`invoices/freelance/01-atelier`](invoices/freelance/01-atelier/) | Editorial invoice, measured table pagination, carried-forward totals |
| Agency retainer invoice | [`invoices/agency/01-fieldwork`](invoices/agency/01-fieldwork/) | Retainer drawdown, time entries, bold signal-orange grid |
| SaaS subscription invoice | [`invoices/saas/01-northstar`](invoices/saas/01-northstar/) | Usage billing, credits, VAT, paid/due/overdue states |
| Construction application | [`invoices/construction/01-ironline`](invoices/construction/01-ironline/) | Schedule of values, retainage, change orders, certification |
| Contract packet | [`contracts/01-ardent`](contracts/01-ardent/) | NDA/MSA/SOW, measured prose pagination, TOC, execution page, signature geometry |
| Fillable form | [`forms/01-meridian`](forms/01-meridian/) | Native AcroForm controls, 73 mapped fields, signature overlay, field-map JSON |
| Shipping label | [`logistics/01-northline`](logistics/01-northline/) | Exact 100 × 150 mm output, Code 128 barcode, quiet-zone validation |
| Accessible report | [`reports/01-aurora`](reports/01-aurora/) | PDF/A-4 + PDF/UA-2, charts, TOC targets, 15 tagged tables |

Each example includes its own template, data payloads, stylesheet, independent
test case, render script, PDFs, previews, and documentation.

## Why these examples are different

HTML-to-PDF rendering is table stakes. These examples focus on the problems that
actually break production documents:

- **Measured pagination.** Invoices and contracts measure rendered content and
  repair page plans with data patches. Typography and spacing stay unchanged.
- **Geometry from the test case.** Contract signatures, form fields, label
  barcodes, and report sections return coordinates through `testResults` — no
  `data.pb` parsing required.
- **Fillable PDF forms.** Standard HTML controls become tagged AcroForm fields,
  with a separate overlay box for signatures.
- **Exact physical output.** Shipping labels use custom page dimensions,
  locally generated Code 128 barcodes, image-loaded checks, and scanner quiet
  zones.
- **Accessible mixed media.** Aurora combines PDF/A-4, PDF/UA-2, chart images,
  TOC targets, scoped table headers, and running headers.
- **Self-contained examples.** Every folder can be installed and rendered on its
  own with user-provided ForkPDF credentials.

## Design principles

1. **One canvas, fixed slots.** No unpredictable reflow.
2. **Local fonts and reserved image boxes.** No font-swap or image-load shifts.
3. **One Nunjucks template per example.** The template computes page breaks and
   carry rows from the payload.
4. **Measured pagination.** Long documents use measured page plans; table
   columns, typography, and spacing do not change.
5. **Geometry from the test case.** Fields, labels, charts, and sections can
   return coordinates without parsing a separate spatial file.
6. **Compliance is part of the output.** Tagged PDFs, AcroForm, PDF/A-4, and
   PDF/UA-2 are part of the example architecture.
7. **No committed secrets or temporary files.** Credentials come from the
   environment; `.pb` and temp render artifacts stay out of the repository.

## Quick start

Requires **Node.js 18+** and a ForkPDF API key and project ID.

```bash
git clone https://gitlab.com/forkpdf/examples.git
cd examples/invoices/freelance/01-atelier

npm install
cp .env.example .env
# Fill in FORKPDF_API_KEY and FORKPDF_PROJECT_ID

set -a && . ./.env && set +a
npm run render
```

Each example follows the same pattern. Render one payload with:

```bash
npm run render -- <variant>
```

Run the TypeScript checks with:

```bash
npm run check
```

## Repository checks

Install every example and run the full local verification:

```bash
npm run examples:install
npm run examples:check
npm run check:links
```

`npm run examples:verify` combines installation, type checks, and testcase
syntax checks for local verification or any CI environment. It does **not**
render PDFs, so no ForkPDF credentials are needed and no API calls are consumed.

```bash
npm run examples:verify
```

This repository does not include a GitLab CI pipeline. Run the checks locally
before committing changes.

## Compliance and output

- Invoices, contracts, forms, and labels are tagged A4 or exact-size PDFs.
- Aurora requests **PDF/A-4** and **PDF/UA-2** for every report.
- Aurora output is tagged PDF 2.0 with `pdfaid:part="4"` and
  `pdfuaid:part="2"` XMP metadata.
- PDF/UA generation is currently marked experimental by ForkPDF. It is
  machine-validated and has representative NVDA + Edge testing, but this
  repository does not present it as a formal certification.
- PDFs, selected previews, and geometry/report JSON are committed so examples can
  be inspected without running the API.
- No API keys, customer data, or `.pb` files are committed.

## Repository layout

```text
examples/
├── invoices/
│   ├── freelance/01-atelier/
│   ├── agency/01-fieldwork/
│   ├── saas/01-northstar/
│   └── construction/01-ironline/
├── contracts/
│   └── 01-ardent/
├── forms/
│   └── 01-meridian/
├── logistics/
│   └── 01-northline/
└── reports/
    └── 01-aurora/
```

## Documentation

- [Invoice examples](invoices/README.md)
- [Contract examples](contracts/README.md)
- [Form examples](forms/README.md)
- [Logistics examples](logistics/README.md)
- [Report examples](reports/README.md)

ForkPDF documentation: [forkpdf.com](https://forkpdf.com)

## Security

Never commit API keys or customer data. Each example reads credentials from
`FORKPDF_API_KEY` and `FORKPDF_PROJECT_ID`; only `.env.example` is committed.
See [SECURITY.md](SECURITY.md) for reporting and credential guidance.

## License

MIT. Bundled fonts retain their original OFL licenses. See [LICENSE](LICENSE).
