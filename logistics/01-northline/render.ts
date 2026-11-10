#!/usr/bin/env node
/**
 * Render Northline Express shipping labels through the ForkPDF API.
 *
 * One Nunjucks template + one payload per variant. A Code 128 barcode is
 * generated from each tracking number and injected as a data URI. The test
 * case verifies the exact 100 × 150 mm page and returns label geometry.
 *
 *   npm install
 *   export FORKPDF_API_KEY=your_api_key
 *   export FORKPDF_PROJECT_ID=...
 *   npm run render
 */

import fs from 'node:fs';
import path from 'node:path';
import { ForkPDFClient, ForkPDFError } from 'forkpdf';

const bwip = require('bwip-js') as {
  toBuffer: (options: Record<string, unknown>) => Promise<Buffer>;
};

interface Carrier {
  name: string;
  shortName: string;
  mark: string;
  tagline: string;
  website: string;
  support: string;
}

interface Address {
  name: string;
  address1: string;
  address2: string;
  postcode: string;
  country: string;
}

interface ShipTo extends Address {
  company: string;
  phone: string;
}

interface Shipment {
  tracking: string;
  barcodeValue: string;
  orderRef: string;
  service: string;
  network: string;
  weight: string;
  dimensions: string;
  parcel: string;
  sortCode: string;
  hub: string;
  date: string;
  reference: string;
  customs?: string;
}

interface LabelData {
  carrier: Carrier;
  shipFrom: Address;
  shipTo: ShipTo;
  shipment: Shipment;
  barcode?: string;
}

interface LabelElement {
  id: string;
  type: string;
  page: number;
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  normalized: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface LabelMap {
  coordinateSystem: string;
  unit: string;
  pageSize: {
    width: number;
    height: number;
  };
  pageCount: number;
  elements: LabelElement[];
  barcode: {
    value: string;
    loaded: boolean;
    imageBox: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    quietZone: {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };
  };
}

interface TestResults {
  success: boolean;
  pages?: number;
  elements?: number;
  barcodeLoaded?: boolean;
  labelMap?: LabelMap;
  total_attempts: number;
  reason?: string;
  [key: string]: unknown;
}

type Variant = 'domestic' | 'international' | 'multi' | 'stress';

const VARIANTS: Variant[] = ['domestic', 'international', 'multi', 'stress'];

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

async function barcodeDataUri(value: string): Promise<string> {
  const png = await bwip.toBuffer({
    bcid: 'code128',
    text: value,
    scale: 4,
    height: 10,
    includetext: false,
    backgroundcolor: 'FFFFFF',
    barcolor: '000000',
    paddingwidth: 8,
    paddingheight: 8,
  });

  return `data:image/png;base64,${png.toString('base64')}`;
}

async function renderVariant(
  client: ForkPDFClient,
  variant: Variant,
  template: string,
  css: string,
  testCase: string
): Promise<void> {
  const dataFiles: Record<Variant, string> = {
    domestic: 'data.domestic.json',
    international: 'data.international.json',
    multi: 'data.multi-parcel.json',
    stress: 'data.stress.json',
  };

  const outputNames: Record<Variant, string> = {
    domestic: 'northline-domestic.pdf',
    international: 'northline-international.pdf',
    multi: 'northline-multi-parcel.pdf',
    stress: 'northline-stress.pdf',
  };

  const mapNames: Record<Variant, string> = {
    domestic: 'northline-domestic-label.json',
    international: 'northline-international-label.json',
    multi: 'northline-multi-parcel-label.json',
    stress: 'northline-stress-label.json',
  };

  const data = readJson<LabelData>(dataFiles[variant]);
  data.barcode = await barcodeDataUri(data.shipment.barcodeValue);

  const tempDir = path.join(outputDir, `.tmp-${variant}`);
  fs.rmSync(tempDir, { recursive: true, force: true });

  try {
    const result = await client.generate({
      htmlContent: template,
      css,
      data,
      width: '100mm',
      height: '150mm',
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

    if (!testResults.labelMap) {
      throw new Error(`${variant}: testResults did not include labelMap`);
    }

    const pdfSource = result.pdfFilePath || path.join(tempDir, 'document.pdf');
    if (!fs.existsSync(pdfSource)) {
      throw new Error(`${variant}: API did not return document.pdf`);
    }

    const pdfPath = path.join(outputDir, outputNames[variant]);
    fs.rmSync(pdfPath, { force: true });
    fs.renameSync(pdfSource, pdfPath);

    const manifest = {
      carrier: data.carrier.name,
      tracking: data.shipment.tracking,
      orderRef: data.shipment.orderRef,
      sourcePdf: outputNames[variant],
      ...testResults.labelMap,
    };

    fs.writeFileSync(
      path.join(outputDir, mapNames[variant]),
      JSON.stringify(manifest, null, 2) + '\n'
    );

    console.log(
      `${variant}: ${testResults.total_attempts} attempt(s), PDF ${fs.statSync(pdfPath).size} bytes`
    );
    console.log(
      `${variant}: barcode ${testResults.barcodeLoaded ? 'loaded' : 'missing'}, ${testResults.elements} elements -> output/${mapNames[variant]}`
    );
    console.log(
      `${variant}: testResults ${JSON.stringify({
        success: testResults.success,
        pages: testResults.pages,
        elements: testResults.elements,
        barcodeLoaded: testResults.barcodeLoaded,
        total_attempts: testResults.total_attempts,
      })}`
    );
  } finally {
    // Remove the temporary render directory.
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });

  const client = new ForkPDFClient(apiKey, projectId);
  const template = fs.readFileSync(path.join(dir, 'label.njk'), 'utf8');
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
