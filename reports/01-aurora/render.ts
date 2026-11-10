#!/usr/bin/env node
/**
 * Render the Aurora Grid annual review through the ForkPDF API.
 *
 * One Nunjucks template + one payload per variant. Charts are generated as
 * local SVG data URIs. The render requests PDF/A-4 + PDF/UA-2, and testcase.js
 * verifies TOC targets, charts, tables, and running headers/footers.
 *
 *   npm install
 *   export FORKPDF_API_KEY=your_api_key
 *   export FORKPDF_PROJECT_ID=...
 *   npm run render
 */

import fs from 'node:fs';
import path from 'node:path';
import { ForkPDFClient, ForkPDFError } from 'forkpdf';
import {
  CHART_COLORS,
  barChart,
  donutChart,
  lineChart,
  svgDataUri,
} from './charts';

interface Company {
  name: string;
  shortName: string;
  mark: string;
  tagline: string;
  website: string;
  email: string;
  registered: string;
}

interface ReportDocument {
  title: string;
  shortTitle: string;
  reference: string;
  year: string;
  period: string;
  published: string;
  status: {
    label: string;
    key: string;
  };
  classification: string;
  framework: string;
  auditor: string;
  pageCount: number;
}

interface Section {
  id: string;
  title: string;
  page: number;
}

interface Stat {
  label: string;
  value: string;
}

interface Kpi extends Stat {
  change: string;
  note: string;
}

interface ReportData {
  company: Company;
  document: ReportDocument;
  sections: Section[];
  report: {
    headline: string;
    intro: string;
    coverStats: Stat[];
    kpis: Kpi[];
    executiveNarrative: string[];
    ceoQuote: string;
    boardRecommendation: string;
    priorities: Array<{ title: string; text: string }>;
    scorecard: string[][];
    financial: {
      quarters: string[];
      revenue: number[];
      margin: number[];
      narrative: string[];
      highlights: string[][];
      cash: { operating: string; capex: string; netDebt: string };
    };
    margin: {
      narrative: string[];
      rows: string[][];
      bridge: string[][];
    };
    segments: {
      narrative: string;
      callout: string;
      data: Array<{
        name: string;
        value: number;
        amount: string;
        growth: string;
        growthValue: number;
        margin: string;
        note: string;
      }>;
    };
    operations: {
      narrative: string;
      items: Array<{ label: string; value: string; note: string }>;
      rows: string[][];
      pipeline: string[][];
    };
    risks: {
      narrative: string;
      rows: string[][];
      movement: string[][];
    };
    outlook: {
      narrative: string;
      targets: Array<{ label: string; value: string; note: string }>;
      priorities: string[];
      framework: string[][];
      scenarios: string[][];
    };
    appendix: {
      note: string;
      rows: string[][];
      measures: string[][];
      calendar: string[][];
    };
    charts?: {
      revenue: string;
      margin: string;
      segments: string;
      segmentGrowth: string;
    };
  };
}

interface ReportMap {
  coordinateSystem: string;
  unit: string;
  pageSize: {
    width: number;
    height: number;
  };
  pageCount: number;
  sections: Array<{ id: string; page: number }>;
  charts: Array<{
    id: string;
    page: number;
    loaded: boolean;
    box: { x: number; y: number; width: number; height: number };
  }>;
  tables: Array<{ id: string; page: number }>;
}

interface TestResults {
  success: boolean;
  pageCount?: number;
  sections?: number;
  charts?: number;
  tables?: number;
  reportMap?: ReportMap;
  total_attempts: number;
  reason?: string;
  [key: string]: unknown;
}

type Variant = 'annual' | 'quarterly' | 'investor' | 'stress';

const VARIANTS: Variant[] = ['annual', 'quarterly', 'investor', 'stress'];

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
    annual: 'data.annual.json',
    quarterly: 'data.quarterly.json',
    investor: 'data.investor.json',
    stress: 'data.stress.json',
  };

  const outputNames: Record<Variant, string> = {
    annual: 'aurora-annual-review.pdf',
    quarterly: 'aurora-quarterly-board.pdf',
    investor: 'aurora-investor-update.pdf',
    stress: 'aurora-stress.pdf',
  };

  const mapNames: Record<Variant, string> = {
    annual: 'aurora-annual-review-report.json',
    quarterly: 'aurora-quarterly-board-report.json',
    investor: 'aurora-investor-update-report.json',
    stress: 'aurora-stress-report.json',
  };

  const data = readJson<ReportData>(dataFiles[variant]);
  data.report.charts = {
    revenue: svgDataUri(barChart(data.report.financial.revenue)),
    margin: svgDataUri(lineChart(data.report.financial.margin)),
    segments: svgDataUri(
      donutChart(
        data.report.segments.data.map((segment) => segment.value),
        [CHART_COLORS.forest, CHART_COLORS.copper, CHART_COLORS.sand]
      )
    ),
    segmentGrowth: svgDataUri(
      barChart(
        data.report.segments.data.map((segment) => segment.growthValue),
        CHART_COLORS.forest
      )
    ),
  };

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
      targetLang: 'en',
      compliance: {
        pdfA: '4',
        pdfUa: 2,
      },
      outputDir: tempDir,
      testCase,
    });

    const testResults = result.testResults as TestResults | null | undefined;
    if (!testResults) {
      throw new Error(`${variant}: API did not return testResults`);
    }

    if (!testResults.reportMap) {
      throw new Error(`${variant}: testResults did not include reportMap`);
    }

    const pdfSource = result.pdfFilePath || path.join(tempDir, 'document.pdf');
    if (!fs.existsSync(pdfSource)) {
      throw new Error(`${variant}: API did not return document.pdf`);
    }

    const pdfPath = path.join(outputDir, outputNames[variant]);
    fs.rmSync(pdfPath, { force: true });
    fs.renameSync(pdfSource, pdfPath);

    const manifest = {
      document: {
        number: data.document.reference,
        title: `${data.document.title} ${data.document.year}`,
        period: data.document.period,
      },
      sourcePdf: outputNames[variant],
      ...testResults.reportMap,
    };

    fs.writeFileSync(
      path.join(outputDir, mapNames[variant]),
      JSON.stringify(manifest, null, 2) + '\n'
    );

    console.log(
      `${variant}: ${testResults.total_attempts} attempt(s), PDF ${fs.statSync(pdfPath).size} bytes`
    );
    console.log(
      `${variant}: ${testResults.sections} sections, ${testResults.charts} charts, ${testResults.tables} tables -> output/${mapNames[variant]}`
    );
    console.log(
      `${variant}: compliance ${JSON.stringify(result.complianceStatus || {})}`
    );
    console.log(
      `${variant}: testResults ${JSON.stringify({
        success: testResults.success,
        pageCount: testResults.pageCount,
        sections: testResults.sections,
        charts: testResults.charts,
        tables: testResults.tables,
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
  const template = fs.readFileSync(path.join(dir, 'report.njk'), 'utf8');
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
