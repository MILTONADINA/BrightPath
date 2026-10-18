#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const MIN_PORTAL_COVERAGE_FILES = 2700;

export function portalCoverageFileCount(report) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) return 0;
  return Object.keys(report).filter((file) => {
    const normalized = file.replaceAll('\\', '/');
    return (
      normalized.includes('/apps/portal/src/') &&
      /\.(?:ts|tsx)$/.test(normalized) &&
      !/\.(?:test|spec)\.(?:ts|tsx)$/.test(normalized) &&
      !normalized.includes('/src/tests/')
    );
  }).length;
}

export function validatePortalCoverageSurface(report) {
  const count = portalCoverageFileCount(report);
  return {
    count,
    ok: count >= MIN_PORTAL_COVERAGE_FILES,
  };
}

function main() {
  const reportPath = process.argv[2];
  if (!reportPath) {
    console.error('FAIL: usage: check-portal-coverage-surface.mjs <coverage-final.json>');
    process.exit(2);
  }
  let report;
  try {
    report = JSON.parse(readFileSync(reportPath, 'utf8'));
  } catch (error) {
    console.error(`FAIL: cannot read portal coverage report: ${error.message}`);
    process.exit(2);
  }
  const result = validatePortalCoverageSurface(report);
  if (!result.ok) {
    console.error(
      `FAIL: portal coverage contains ${result.count} production source files ` +
        `(floor ${MIN_PORTAL_COVERAGE_FILES}); untouched files are missing from the denominator.`,
    );
    process.exit(1);
  }
  console.log(
    `PASS: portal coverage denominator contains ${result.count} production source files`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
