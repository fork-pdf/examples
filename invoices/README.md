# HTML-to-PDF invoice templates

Production-ready HTML-to-PDF invoice templates for freelancers, agencies, SaaS
billing, and construction progress billing. Invoices are the first template
family because they combine high search demand, clear business value, and
obvious layout failure modes: split tables, orphaned totals, overlapping
footers, clipped descriptions, and payment blocks pushed away from the total.

Part of the [ForkPDF HTML-to-PDF examples](../README.md).

![Atelier freelance invoice HTML-to-PDF preview](freelance/01-atelier/output/atelier-balanced-preview.png)

## Family plan

| Variant | Audience | Layout character |
|---|---|---|
| [`freelance/01-atelier`](freelance/01-atelier/) | Studios, freelancers, consultants | Warm editorial, serif display, 5/7/35-row payloads plus a 14-row oversized stress payload with measured pagination |
| [`agency/01-fieldwork`](agency/01-fieldwork/) | Agencies and retainers | Bold signal-orange grid, retainer drawdown, time entries, 8/13/30-row payloads plus measured stress pagination |
| [`saas/01-northstar`](saas/01-northstar/) | SaaS and subscription billing | Navy/electric-blue statement, seats, usage, credits, tax/VAT, measured pagination |
| [`construction/01-ironline`](construction/01-ironline/) | Construction progress billing | Graphite/safety-amber application, schedule of values, retainage, change orders, measured pagination |

## Shared rules

- A4 portrait, fixed slots, one flexible content region.
- Amounts use tabular figures and reserved column widths.
- Totals, payment details, and signature blocks stay together.
- Long invoices paginate with carried/brought-forward rows; the table rhythm
  does not change.
- Page mode is `single-page` or `paginated`; the test case may patch measured
  page sizes when a layout invariant fails.
- Each template uses one Nunjucks file plus data payloads, rendered through the
  ForkPDF API.

## Status

Atelier, Fieldwork, Northstar, and Ironline use the hosted ForkPDF API.
Credentials are read from `FORKPDF_API_KEY` and `FORKPDF_PROJECT_ID`.

Atelier’s stress payload runs the self-healing test in 3 attempts with a measured
`8 / 6` split, using page sizes only; typography and spacing stay unchanged.

Fieldwork’s stress payload runs in 2 attempts with a measured `10 / 4` split,
also without changing typography or spacing.

Northstar uses the same measured-pagination architecture for subscription, annual,
and metered-usage invoices, with paid/due/overdue status badges.

Ironline applies the same loop to construction progress billing: a dense
schedule of values, retainage and previous-payment math, change orders, and a
certification block that stays with the final totals.
