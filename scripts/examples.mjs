#!/usr/bin/env node
/**
 * Run install/check commands across every self-contained example.
 *
 *   node scripts/examples.mjs install
 *   node scripts/examples.mjs check
 *   node scripts/examples.mjs verify
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const examples = [
  'invoices/freelance/01-atelier',
  'invoices/agency/01-fieldwork',
  'invoices/saas/01-northstar',
  'invoices/construction/01-ironline',
  'contracts/01-ardent',
  'forms/01-meridian',
  'logistics/01-northline',
  'reports/01-aurora',
];

const modes = new Set(['install', 'check', 'verify']);
const mode = process.argv[2] || 'check';

if (!modes.has(mode)) {
  console.error(`Unknown mode "${mode}". Use install, check, or verify.`);
  process.exit(1);
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
    shell: false,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} failed in ${path.relative(root, cwd)}`
    );
  }
}

function checkExample(relativeDir) {
  const dir = path.join(root, relativeDir);
  const packageFile = path.join(dir, 'package.json');

  if (!fs.existsSync(dir) || !fs.existsSync(packageFile)) {
    throw new Error(`Missing example or package.json: ${relativeDir}`);
  }

  console.log(`\n=== ${relativeDir}`);

  if (mode === 'install' || mode === 'verify') {
    run(npm, ['ci', '--no-audit', '--no-fund'], dir);
  }

  if (mode === 'check' || mode === 'verify') {
    run(npm, ['run', 'check'], dir);
    run(process.execPath, ['--check', 'testcase.js'], dir);
  }
}

let failed = 0;

for (const example of examples) {
  try {
    checkExample(example);
  } catch (error) {
    failed += 1;
    console.error(`\nFAILED ${example}`);
    console.error(error instanceof Error ? error.message : error);
  }
}

if (failed > 0) {
  console.error(`\n${failed} of ${examples.length} examples failed.`);
  process.exit(1);
}

console.log(`\nPassed ${examples.length} examples (${mode}).`);
