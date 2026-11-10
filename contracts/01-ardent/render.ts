#!/usr/bin/env node
/**
 * Render the Ardent Systems contract packet through the ForkPDF API.
 *
 * One Nunjucks template + one data payload per variant. The template owns the
 * cover, contents, measured body pages, signature page, schedules, and page
 * numbering. The optional `fields` variant also returns signature field geometry
 * from the test case and writes it beside the PDF.
 *
 *   npm install
 *   export FORKPDF_API_KEY=your_api_key
 *   export FORKPDF_PROJECT_ID=...
 *   npm run render
 */

import fs from 'node:fs';
import path from 'node:path';
import { ForkPDFClient, ForkPDFError } from 'forkpdf';

interface Party {
  name: string;
  shortName: string;
  tagline?: string;
  address: string[];
  companyNumber: string;
  email: string;
  website?: string;
  contact?: string;
  initials: string;
  signatoryName: string;
  signatoryTitle: string;
}

interface DocumentMeta {
  type: string;
  shortTitle: string;
  number: string;
  version: string;
  status: {
    label: string;
    key: string;
  };
  effectiveDate: string;
  governingLaw: string;
  jurisdiction: string;
  classification: string;
  owner: string;
  summary: string;
  parentAgreement?: string;
}

interface Execution {
  intro: string;
  note: string;
}

interface ContractBlock {
  id: string;
  kind: 'preamble' | 'heading' | 'para' | 'list' | 'callout';
  section?: string;
  number?: string;
  title?: string;
  lead?: string;
  text?: string;
  items?: string[];
  label?: string;
}

interface Schedule {
  id: string;
  title: string;
  intro: string;
  table: {
    columns: string[];
    widths: string[];
    rows: string[][];
  };
  notes: string[];
}

interface ContractData {
  provider: Party;
  customer: Party;
  document: DocumentMeta;
  execution: Execution;
  blocks: ContractBlock[];
  schedules: Schedule[];
  pageBudget: number;
  pageSizes?: number[];
  showFieldMap?: boolean;
}

interface FieldBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ContractField {
  id: string;
  type: string;
  signer: string;
  label: string;
  required: boolean;
  page: number;
  box: FieldBox;
  normalized: FieldBox;
}

interface FieldMap {
  coordinateSystem: string;
  pageSize: {
    width: number;
    height: number;
    unit: string;
  };
  pageCount: number;
  fields: ContractField[];
}

interface TestResults {
  success: boolean;
  pageBudget?: number;
  pageSizes?: number[];
  totalPages?: number;
  bodyPages?: number;
  blocks?: number;
  carriedRows?: number;
  broughtRows?: number;
  total_attempts: number;
  fieldMap?: FieldMap;
  reason?: string;
  [key: string]: unknown;
}

type Variant = 'nda' | 'msa' | 'sow' | 'stress' | 'fields';

const VARIANTS: Variant[] = ['nda', 'msa', 'sow', 'stress', 'fields'];
const DEFAULT_VARIANTS: Variant[] = ['nda', 'msa', 'sow', 'stress'];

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
  font-family: 'Source Serif 4';
  src: url(data:font/woff2;base64,${encode('SourceSerif4-latin.woff2')}) format('woff2');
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
    nda: 'data.nda.json',
    msa: 'data.msa.json',
    sow: 'data.sow.json',
    stress: 'data.stress.json',
    fields: 'data.msa.json',
  };

  const outputNames: Record<Variant, string> = {
    nda: 'ardent-nda.pdf',
    msa: 'ardent-msa.pdf',
    sow: 'ardent-sow.pdf',
    stress: 'ardent-stress.pdf',
    fields: 'ardent-msa-fields.pdf',
  };

  const sourceData = readJson<ContractData>(dataFiles[variant]);
  const data =
    variant === 'fields'
      ? { ...sourceData, showFieldMap: true }
      : sourceData;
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

    if (variant === 'fields') {
      if (!testResults.fieldMap) {
        throw new Error('fields: testResults did not include fieldMap');
      }

      const manifest = {
        document: {
          number: data.document.number,
          type: data.document.type,
        },
        sourcePdf: 'ardent-msa.pdf',
        fieldMapPdf: outputNames.fields,
        ...testResults.fieldMap,
      };

      fs.writeFileSync(
        path.join(outputDir, 'ardent-msa-fields.json'),
        JSON.stringify(manifest, null, 2) + '\n'
      );

      console.log(
        `fields: ${testResults.fieldMap.fields.length} fields -> output/ardent-msa-fields.json`
      );
    }

    console.log(
      `${variant}: ${testResults.total_attempts} attempt(s), PDF ${fs.statSync(pdfPath).size} bytes`
    );

    const logResults: Record<string, unknown> = { ...testResults };
    if (testResults.fieldMap) {
      logResults.fieldMap = {
        coordinateSystem: testResults.fieldMap.coordinateSystem,
        pageSize: testResults.fieldMap.pageSize,
        pageCount: testResults.fieldMap.pageCount,
        fields: `${testResults.fieldMap.fields.length} fields`,
      };
    }
    console.log(`${variant}: testResults ${JSON.stringify(logResults)}`);
  } finally {
    // Remove the temporary render directory.
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });

  const client = new ForkPDFClient(apiKey, projectId);
  const template = fs.readFileSync(path.join(dir, 'contract.njk'), 'utf8');
  const testCase = fs.readFileSync(path.join(dir, 'testcase.js'), 'utf8');
  const css =
    fontFaces() + fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');

  const requested = process.argv.slice(2);
  const selected: Variant[] =
    requested.length > 0 ? (requested as Variant[]) : DEFAULT_VARIANTS;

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
