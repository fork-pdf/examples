# Shipping label and logistics PDF templates

Exact-size shipping label and logistics PDF examples built with the ForkPDF API.
They cover physical dimensions, barcodes, scanner quiet zones, and operational
print constraints. They are deliberately not A4 documents.

Part of the [ForkPDF HTML-to-PDF examples](../README.md).

![Northline 100 × 150 mm shipping label PDF](01-northline/output/northline-domestic-preview.png)

## Examples

| Example | Document family | Layout character |
|---|---|---|
| [`01-northline`](01-northline/) | Shipping label | 100 × 150 mm monochrome label, Code 128 barcode, quiet-zone validation, 11 label-geometry elements |

## Shared rules

- One Nunjucks template plus data payloads, rendered through the ForkPDF API.
- Exact custom page sizes rather than A4.
- Barcode generation is local to the render script; no external barcode service.
- The test case verifies page dimensions, element bounds, image loading, and
  barcode quiet zones.
- The test case returns label geometry in `testResults.labelMap`; no `spatial`
  output or `data.pb` file is needed.
- Output is monochrome and thermal-printer friendly.
- No credentials or customer data are committed.

## Scope

The label example demonstrates print geometry and barcode placement. It does not
perform optical barcode verification, carrier certification, or real shipping
integration. The carrier and addresses are fictional.

## Status

Northline is complete: four payloads, four exact-size one-page PDFs, four label-map
JSON files, selected previews, and passing type checks.
