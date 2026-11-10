# Security

## API credentials

These examples call the hosted ForkPDF API with user-provided credentials.

- Never commit `FORKPDF_API_KEY`, `FORKPDF_PROJECT_ID`, or `.env` files.
- Use the committed `.env.example` as a template.
- Keep credentials in your local environment or secret manager.
- Rotate a key immediately if it is exposed.

The repository `.gitignore` excludes `.env`, `.env.*` (except `.env.example`),
and temporary render artifacts.

## Sample data

All companies, people, addresses, financial figures, and contract terms in these
examples are fictional. Do not add real customer data, personal data, or
confidential documents to fixtures or previews.

## Generated output

PDFs and previews are committed for inspection. Temporary spatial bundles
(`data.pb`), render directories, and ZIP bundles are not committed.

## Reporting a vulnerability

Do not open a public issue containing credentials, customer data, or an
exploitable proof of concept. Use GitLab's private vulnerability reporting for
this project, or contact the repository owner privately.
