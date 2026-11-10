#!/usr/bin/env node
/**
 * Check relative Markdown links and image references without dependencies.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const markdownFiles = [];
const missing = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;

    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      markdownFiles.push(fullPath);
    }
  }
}

function isExternal(target) {
  return (
    target.startsWith('http://') ||
    target.startsWith('https://') ||
    target.startsWith('mailto:') ||
    target.startsWith('//') ||
    target.startsWith('#')
  );
}

function checkMarkdown(file) {
  const text = fs.readFileSync(file, 'utf8');
  const linkPattern = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;

  while ((match = linkPattern.exec(text)) !== null) {
    const rawTarget = match[1];
    if (isExternal(rawTarget)) continue;

    const withoutFragment = rawTarget.split('#')[0];
    if (!withoutFragment) continue;

    const target = path.resolve(path.dirname(file), decodeURIComponent(withoutFragment));
    if (!fs.existsSync(target)) {
      missing.push({
        file: path.relative(root, file),
        target: rawTarget,
      });
    }
  }
}

walk(root);
markdownFiles.sort().forEach(checkMarkdown);

if (missing.length > 0) {
  console.error(`Missing ${missing.length} relative Markdown target(s):`);
  for (const item of missing) {
    console.error(`- ${item.file} -> ${item.target}`);
  }
  process.exit(1);
}

console.log(
  `Checked ${markdownFiles.length} Markdown files: all relative links resolve.`
);
