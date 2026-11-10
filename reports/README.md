# Accessible HTML-to-PDF report templates

Accessible HTML-to-PDF report examples. Reports are the fourth template family:
they cover mixed-media pagination, charts and images, table of contents
integrity, tagged tables, and accessible PDF output.

Part of the [ForkPDF HTML-to-PDF examples](../README.md).

![Aurora accessible PDF/A-4 and PDF/UA-2 annual report](01-aurora/output/aurora-annual-cover.png)

## Examples

| Example | Document family | Layout character |
|---|---|---|
| [`01-aurora`](01-aurora/) | Annual review / board report / investor update | 10-page forest-and-copper report, PDF/A-4 + PDF/UA-2, eight TOC targets, four SVG charts, fifteen tagged tables, report-map JSON |

## Shared rules

- One Nunjucks template plus data payloads, rendered through the ForkPDF API.
- Fixed A4 page architecture with running headers and footers.
- Charts are reserved image figures with alt text; no chart reflow.
- TOC page numbers are verified against the rendered section pages.
- Tables use captions and scoped headers.
- The test case validates page count, TOC targets, chart image loading, chart
  bounds, and table integrity.
- The test case returns section, chart, and table geometry in
  `testResults.reportMap`; no `spatial` output or `data.pb` is needed.
- PDF/A-4 and PDF/UA-2 are requested for every report.
- No credentials or customer data are committed.

## Compliance

Aurora requests PDF/A-4 and PDF/UA-2. The API returns:

- PDF/A: stable
- PDF/UA: experimental
- Font embedding: verified

The PDF is tagged, version 2.0, and includes the PDF/A-4 and PDF/UA-2 XMP
identifiers. PDF/UA generation is machine-validated and has representative NVDA
+ Edge testing, but it is not presented as a formal certification.

## Scope

Aurora is a static annual review. It does not connect to a live data warehouse,
generate charts from remote data, or provide a regulated filing workflow. The
company and financials are fictional.

## Status

Aurora is complete: four payloads, four PDF/A-4 + PDF/UA-2 PDFs, four report-map
JSON files, selected previews, and passing type checks.
