# Fillable PDF form templates

Fillable PDF form examples built with the ForkPDF API. Forms are the third
template family: they exercise interactive AcroForm controls, strict field
placement, and geometry returned to an application so the same PDF can be used
by a real onboarding or signing flow.

Part of the [ForkPDF HTML-to-PDF examples](../README.md).

![Meridian fillable supplier onboarding PDF form](01-meridian/output/meridian-standard-form.png)

## Examples

| Example | Document family | Layout character |
|---|---|---|
| [`01-meridian`](01-meridian/) | Supplier onboarding | Deep-teal/sand four-page packet, native AcroForm fields, 73 mapped boxes, signature overlay, field-map JSON |

## Shared rules

- A4 portrait with fixed page shells and shared headers/footers.
- One Nunjucks template plus data payloads, rendered through the ForkPDF API.
- Native HTML form controls are converted with `pdfForm: true`.
- Every control is wrapped in a `data-field-id` element.
- The test case validates page bounds, duplicate IDs, overlaps, control wrapping,
  and signature placement.
- The test case returns field geometry in `testResults.fieldMap`; no `spatial`
  output or `data.pb` file is needed.
- `render.ts` expands the compact test result into a readable field-map JSON
  beside each PDF.
- No credentials or customer data are committed.

## Scope

The form family demonstrates fillable AcroForm fields and placement geometry. It
does **not** implement an e-signature envelope, signer identity, consent capture,
tamper evidence, or an audit trail. The signature box is an overlay target, not a
cryptographic signature field.

## Status

Meridian is complete: four payloads, four tagged A4 AcroForm PDFs, four field-map
JSON files, selected previews, and passing type checks.
