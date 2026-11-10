#!/usr/bin/env node
/**
 * Render Meridian Works supplier onboarding forms through the ForkPDF API.
 *
 * One Nunjucks template + one payload per variant. The render uses pdfForm so
 * standard HTML controls become fillable AcroForm fields. testcase.js returns
 * the field geometry in testResults.fieldMap, which is written beside each PDF.
 *
 *   npm install
 *   export FORKPDF_API_KEY=your_api_key
 *   export FORKPDF_PROJECT_ID=...
 *   npm run render
 */

import fs from 'node:fs';
import path from 'node:path';
import { ForkPDFClient, ForkPDFError } from 'forkpdf';

interface Buyer {
  name: string;
  shortName: string;
  mark: string;
  tagline: string;
  address: string[];
  companyNumber: string;
  email: string;
  website: string;
  formOwner: string;
}

interface FormDocument {
  type: string;
  shortTitle: string;
  number: string;
  version: string;
  status: {
    label: string;
    key: string;
  };
  classification: string;
  owner: string;
  issued: string;
  due: string;
  summary: string;
  instructions: string[];
}

interface Options {
  countries: string[];
  currencies: string[];
  yesNo: string[];
}

interface Address {
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
}

interface Contact {
  name: string;
  role: string;
  email: string;
  phone: string;
}

interface BillingContact extends Contact {
  poRequired: string;
}

interface Tax {
  vatNumber: string;
  taxId: string;
  taxCountry: string;
  currency: string;
}

interface Bank {
  accountName: string;
  bankName: string;
  accountNumber: string;
  sortCode: string;
  iban: string;
  swift: string;
}

interface Owner {
  name: string;
  role: string;
  ownership: string;
  country: string;
}

interface Insurance {
  professionalIndemnity: string;
  publicLiability: string;
  employersLiability: string;
  insurer: string;
  expiry: string;
}

interface Certifications {
  iso27001: boolean;
  iso9001: boolean;
  cyber: boolean;
  modernSlavery: boolean;
  dpa: boolean;
}

interface Compliance {
  sanctions: boolean;
  antiBribery: boolean;
  conflict: boolean;
  dataProtection: boolean;
}

interface Signatory {
  name: string;
  title: string;
  email: string;
  date: string;
}

interface Supplier {
  legalName: string;
  tradingName: string;
  companyNumber: string;
  country: string;
  incorporationDate: string;
  website: string;
  industry: string;
  registeredAddress: Address;
  primaryContact: Contact;
  billingContact: BillingContact;
  tax: Tax;
  bank: Bank;
  ownership: Owner[];
  insurance: Insurance;
  certifications: Certifications;
  compliance: Compliance;
  notes: string;
  signatory: Signatory;
  consent: boolean;
}

interface FormData {
  buyer: Buyer;
  options: Options;
  document: FormDocument;
  supplier: Supplier;
  pageBudget: number;
}

interface FieldBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FormField {
  id: string;
  type: string;
  page: number;
  required: boolean;
  box: FieldBox;
  normalized: FieldBox;
}

interface FieldMapCompact {
  coordinateSystem: string;
  pageSize: [number, number];
  pageCount: number;
  fields: Array<
    [string, string, number, number, number, number, number, number]
  >;
}

interface FormField {
  id: string;
  type: string;
  page: number;
  required: boolean;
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
  fields: FormField[];
}

interface TestResults {
  success: boolean;
  pageBudget?: number;
  totalPages?: number;
  fields?: number;
  requiredFields?: number;
  total_attempts: number;
  fieldMap?: FieldMapCompact;
  reason?: string;
  [key: string]: unknown;
}

type Variant = 'standard' | 'international' | 'contractor' | 'extended';

const VARIANTS: Variant[] = [
  'standard',
  'international',
  'contractor',
  'extended',
];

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

function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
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
    standard: 'data.standard.json',
    international: 'data.international.json',
    contractor: 'data.contractor.json',
    extended: 'data.extended.json',
  };

  const outputNames: Record<Variant, string> = {
    standard: 'meridian-standard.pdf',
    international: 'meridian-international.pdf',
    contractor: 'meridian-contractor.pdf',
    extended: 'meridian-extended.pdf',
  };

  const fieldMapNames: Record<Variant, string> = {
    standard: 'meridian-standard-fields.json',
    international: 'meridian-international-fields.json',
    contractor: 'meridian-contractor-fields.json',
    extended: 'meridian-extended-fields.json',
  };

  const data = readJson<FormData>(dataFiles[variant]);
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
      pdfForm: true,
      targetLang: 'en',
      outputDir: tempDir,
      testCase,
    });

    const testResults = result.testResults as TestResults | null | undefined;
    if (!testResults) {
      throw new Error(`${variant}: API did not return testResults`);
    }

    if (!testResults.fieldMap) {
      throw new Error(`${variant}: testResults did not include fieldMap`);
    }

    const pdfSource = result.pdfFilePath || path.join(tempDir, 'document.pdf');
    if (!fs.existsSync(pdfSource)) {
      throw new Error(`${variant}: API did not return document.pdf`);
    }

    const pdfPath = path.join(outputDir, outputNames[variant]);
    fs.rmSync(pdfPath, { force: true });
    fs.renameSync(pdfSource, pdfPath);

    const fieldMap = testResults.fieldMap;
    const pageWidth = fieldMap.pageSize[0];
    const pageHeight = fieldMap.pageSize[1];
    const fields: FormField[] = fieldMap.fields.map((row) => {
      const [id, type, page, x, y, width, height, required] = row;
      return {
        id,
        type,
        page,
        required: required === 1,
        box: { x, y, width, height },
        normalized: {
          x: round(x / pageWidth, 4),
          y: round(y / pageHeight, 4),
          width: round(width / pageWidth, 4),
          height: round(height / pageHeight, 4),
        },
      };
    });

    const manifest = {
      document: {
        number: data.document.number,
        type: data.document.type,
        version: data.document.version,
      },
      sourcePdf: outputNames[variant],
      coordinateSystem: fieldMap.coordinateSystem,
      pageSize: {
        width: pageWidth,
        height: pageHeight,
        unit: 'pt',
      },
      pageCount: fieldMap.pageCount,
      fields: fields,
    };

    fs.writeFileSync(
      path.join(outputDir, fieldMapNames[variant]),
      JSON.stringify(manifest, null, 2) + '\n'
    );

    console.log(
      `${variant}: ${testResults.total_attempts} attempt(s), PDF ${fs.statSync(pdfPath).size} bytes`
    );
    console.log(
      `${variant}: ${testResults.fieldMap.fields.length} fields, ${testResults.requiredFields} required -> output/${fieldMapNames[variant]}`
    );

    const logResults: Record<string, unknown> = { ...testResults };
    logResults.fieldMap = {
      coordinateSystem: testResults.fieldMap.coordinateSystem,
      pageSize: testResults.fieldMap.pageSize,
      pageCount: testResults.fieldMap.pageCount,
      fields: `${testResults.fieldMap.fields.length} fields`,
    };
    console.log(`${variant}: testResults ${JSON.stringify(logResults)}`);
  } finally {
    // Remove the temporary render directory.
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });

  const client = new ForkPDFClient(apiKey, projectId);
  const template = fs.readFileSync(path.join(dir, 'form.njk'), 'utf8');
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
