# HTML-to-PDF contract templates

Production-ready HTML-to-PDF contract templates. Contracts are the second template
family: they exercise long-form prose, clause-level page breaks, contents page
numbers, initials, execution blocks, schedules, and signature-field geometry —
layout problems that a table-only invoice example does not cover.

Part of the [ForkPDF HTML-to-PDF examples](../README.md).

![Ardent MSA contract HTML-to-PDF example cover](01-ardent/output/ardent-msa-cover.png)

## Examples

| Example | Document family | Layout character |
|---|---|---|
| [`01-ardent`](01-ardent/) | NDA, MSA, SOW, long-form MSA | Oxblood/stone editorial packet, measured prose blocks, contents, execution page, schedules |

## Shared rules

- A4 portrait with fixed cover, contents, body, execution, and schedule shells.
- One Nunjucks template plus data payloads, rendered through the ForkPDF API.
- Body prose is split at block boundaries by a measured page plan; clauses are
  never cut through a line of text.
- Clause headings stay with at least the first following block.
- Contents page numbers are recomputed from the final body plan.
- Page numbers, initials, and the execution page are part of the template.
- The test case patches only `pageSizes` and `measurePass`; typography and
  spacing stay unchanged.
- The test case can also return signature, date, and initials boxes in
  `testResults.fieldMap`; no `spatial` output or `data.pb` is needed.
- No credentials, customer data, or generated `.pb` files are committed.

## Scope

Ardent is a static contract packet. It is **not** an e-signature product and does
not implement an envelope, audit trail, identity verification, or signing
workflow. Its field map is placement geometry for an app overlay, not a complete
signing workflow. The sample terms are fictional and are not legal advice.

## Status

Ardent is complete: four payloads, two production attempts per multi-page render,
exact A4/tagged PDFs, selected previews, and a 20-field MSA signature map returned
by the test case. `npm run check` passes.
