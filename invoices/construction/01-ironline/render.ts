#!/usr/bin/env node
/**
 * Render the Ironline construction progress-billing invoice through the
 * ForkPDF API.
 *
 * One Nunjucks template + one data payload per variant. The template owns
 * contract totals, retainage, pagination, carry-forward values, and measured
 * page splits.
 *
 *   npm install
 *   export FORKPDF_API_KEY=your_api_key
 *   export FORKPDF_PROJECT_ID=...
 *   npm run render
 */

import fs from 'node:fs';
import path from 'node:path';
import { ForkPDFClient, ForkPDFError } from 'forkpdf';

interface Contractor {
  name: string;
  tagline: string;
  email: string;
  website: string;
  vat: string;
  address: string[];
}

interface Owner {
  name: string;
  address: string[];
  email: string;
  contact: string;
}

interface Architect {
  name: string;
  email: string;
}

interface Project {
  name: string;
  number: string;
  address: string;
  contractDate: string;
  applicationNumber: string;
  period: string;
  issued: string;
  due: string;
  status: string;
}

interface Contract {
  originalSum: number;
  changeOrders: number;
  retainageRate: number;
  previousPayments: number;
}

interface Payment {
  method: string;
  accountName: string;
  sortCode: string;
  accountNumber: string;
  iban: string;
  reference: string;
}

interface Tax {
  label: string;
  rate: number;
}

interface ScheduleItem {
  item: string;
  description: string;
  detail: string;
  scheduledValue: number;
  previousCompleted: number;
  thisPeriod: number;
}

interface InvoiceData {
  contractor: Contractor;
  owner: Owner;
  architect: Architect;
  project: Project;
  contract: Contract;
  payment: Payment;
  notes: string;
  tax: Tax;
  items: ScheduleItem[];
  pageSizes?: number[];
}

interface TestResults {
  success: boolean;
  pageBudget: number;
  pageSizes: number[];
  totalPages: number;
  lineItems: number;
  carriedRows: number;
  broughtRows: number;
  total_attempts: number;
  reason?: string;
  [key: string]: unknown;
}

type Variant = 'progress1' | 'progress2' | 'change' | 'stress';

const VARIANTS: Variant[] = ['progress1', 'progress2', 'change', 'stress'];

const dir = __dirname;
const outputDir = path.join(dir, 'output');
const apiKey = process.env.FORKPDF_API_KEY;
const projectId = process.env.FORKPDF_PROJECT_ID;

if (!apiKey || !projectId) {
  console.error('Set FORKPDF_API_KEY and FORKPDF_PROJECT_ID before running this example.');
  process.exit(1);
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as T;
}

function fontFaces(): string {
  const encode = (file: string): string =>
    fs.readFileSync(path.join(dir, 'fonts', file)).toString('base64');

  return `
@font-face {
  font-family: 'Space Grotesk';
  src: url(data:font/woff2;base64,${encode('SpaceGrotesk-latin.woff2')}) format('woff2');
  font-weight: 400 700;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'Inter';
  src: url(data:font/woff2;base64,${encode('Inter-latin.woff2')}) format('woff2');
  font-weight: 400 600;
  font-style: normal;
  font-display: block;
}
`;
}

async function renderVariant(
  client: ForkPDFClient,
  variant: Variant,
  template: string,
  css: string,
  testCase: string
): Promise<void> {
  const dataFiles: Record<Variant, string> = {
    progress1: 'data.progress-1.json',
    progress2: 'data.progress-2.json',
    change: 'data.change-order.json',
    stress: 'data.stress.json',
  };

  const outputNames: Record<Variant, string> = {
    progress1: 'ironline-progress-1.pdf',
    progress2: 'ironline-progress-2.pdf',
    change: 'ironline-change-order.pdf',
    stress: 'ironline-stress.pdf',
  };

  const data = readJson<InvoiceData>(dataFiles[variant]);
  const tempDir = path.join(outputDir, `.tmp-${variant}`);
  fs.rmSync(tempDir, { recursive: true, force: true });

  try {
    const result = await client.generate({
      htmlContent: template,
      css,
      data,
      format: 'A4',
      preferCSSPageSize: true,
      waitUntil: 'load',
      timeout: 30000,
      spatial: true,
      unzip: true,
      outputDir: tempDir,
      testCase,
    });

    const testResults = result.testResults as TestResults | null | undefined;
    if (!testResults) {
      throw new Error(`${variant}: API did not return testResults`);
    }

    const pdfSource = result.pdfFilePath || path.join(tempDir, 'document.pdf');
    if (!fs.existsSync(pdfSource)) {
      throw new Error(`${variant}: API did not return document.pdf`);
    }

    const pdfPath = path.join(outputDir, outputNames[variant]);
    fs.rmSync(pdfPath, { force: true });
    fs.renameSync(pdfSource, pdfPath);

    console.log(
      `${variant}: ${testResults.total_attempts} attempt(s), PDF ${fs.statSync(pdfPath).size} bytes`
    );
    console.log(`${variant}: testResults ${JSON.stringify(testResults)}`);
  } finally {
    // Remove the temporary spatial bundle, including data.pb.
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });

  const client = new ForkPDFClient(apiKey, projectId);
  const template = fs.readFileSync(path.join(dir, 'invoice.njk'), 'utf8');
  const testCase = fs.readFileSync(path.join(dir, 'testcase.js'), 'utf8');
  const css =
    fontFaces() + fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');

  const requested = process.argv.slice(2);
  const selected: Variant[] =
    requested.length > 0 ? (requested as Variant[]) : VARIANTS;

  for (const variant of selected) {
    if (!VARIANTS.includes(variant)) {
      throw new Error(`Unknown variant: ${variant}`);
    }
    await renderVariant(client, variant, template, css, testCase);
  }
})().catch((error: unknown) => {
  if (error instanceof ForkPDFError) {
    console.error(error.message);
    if (error.testResults) {
      console.error(`testResults ${JSON.stringify(error.testResults)}`);
    }
  } else if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }
  process.exit(1);
});
