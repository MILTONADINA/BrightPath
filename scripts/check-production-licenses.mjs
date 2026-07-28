#!/usr/bin/env node

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

// Package metadata usually carries SPDX values, but some packages publish
// human-readable license names. Match both forms so a spelling variant cannot
// turn the legal gate into a false green.
const COPYLEFT_LICENSE =
  /(?:^|[^A-Z0-9])(?:A?GPL|LGPL)(?:[-_. ]?v?\d+(?:\.\d+)*)?(?:-only|-or-later|\+)?(?:$|[^A-Z0-9])|GNU\s+(?:Affero\s+|Lesser\s+)?General\s+Public\s+License/i;

function licenseText(value) {
  if (Array.isArray(value)) {
    return value.map(licenseText).join(' OR ');
  }
  if (value && typeof value === 'object') {
    return Object.values(value).map(licenseText).join(' OR ');
  }
  return String(value ?? '');
}

function requiresCopyleft(license) {
  const text = licenseText(license).trim();
  if (!COPYLEFT_LICENSE.test(text)) {
    return false;
  }

  // SPDX `OR` means the consumer may choose a permissive branch (for example,
  // jszip's "MIT OR GPL-3.0-or-later"). Treating any mention of GPL as a
  // violation would make the gate permanently red despite a valid MIT grant.
  // Evaluate the small SPDX boolean grammar instead: permissive atoms are
  // usable, AND requires both grants, and OR requires either grant.
  const tokens = text.match(/\(|\)|\bAND\b|\bOR\b|\bWITH\b|[^\s()]+/gi) ?? [];
  let index = 0;

  function parsePrimary() {
    if (tokens[index] === '(') {
      index += 1;
      const usable = parseOr();
      if (tokens[index] !== ')') {
        throw new Error('unbalanced SPDX expression');
      }
      index += 1;
      return usable;
    }

    const identifier = tokens[index];
    if (!identifier || /^(?:AND|OR|WITH|\))$/i.test(identifier)) {
      throw new Error('invalid SPDX expression');
    }
    index += 1;
    const usable = !COPYLEFT_LICENSE.test(identifier);
    if (/^WITH$/i.test(tokens[index] ?? '')) {
      index += 1;
      if (!tokens[index]) {
        throw new Error('missing SPDX exception');
      }
      index += 1;
    }
    return usable;
  }

  function parseAnd() {
    let usable = parsePrimary();
    while (/^AND$/i.test(tokens[index] ?? '')) {
      index += 1;
      usable = parsePrimary() && usable;
    }
    return usable;
  }

  function parseOr() {
    let usable = parseAnd();
    while (/^OR$/i.test(tokens[index] ?? '')) {
      index += 1;
      usable = parseAnd() || usable;
    }
    return usable;
  }

  try {
    const usable = parseOr();
    if (index !== tokens.length) {
      throw new Error('unparsed license text');
    }
    return !usable;
  } catch {
    // A non-SPDX human-readable value that mentions a copyleft license cannot
    // be safely interpreted as a permissive alternative.
    return true;
  }
}

export function findForbiddenLicenses(report) {
  if (report?.error) {
    throw new Error(`${report.error.code ?? 'license scan failed'}: ${report.error.message ?? ''}`.trim());
  }

  const groups = Object.entries(report ?? {});
  if (groups.length === 0) {
    throw new Error('license scan returned no production dependencies');
  }

  // `pnpm licenses list --json` groups packages under their normalized license
  // expression. Reading that key avoids license-checker's exact-match bug and
  // ensures the command covers pnpm workspace dependency layouts.
  const entries = groups.flatMap(([license, packages]) => {
    if (Array.isArray(packages)) {
      return packages.map((dependency) => {
        const versions = Array.isArray(dependency.versions)
          ? dependency.versions.join(',')
          : dependency.version ?? dependency.versions ?? 'unknown';
        return {
          dependency: `${dependency.name ?? 'unknown'}@${versions}`,
          license,
        };
      });
    }

    // Keep the checker useful for a license-checker JSON report supplied
    // manually while CI uses pnpm's native workspace-aware report.
    return [{
      dependency: license,
      license: licenseText(packages?.licenses),
    }];
  });

  return entries
    .filter(({ license }) => requiresCopyleft(license));
}

export function checkLicenseReport(reportPath) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const forbidden = findForbiddenLicenses(report);

  if (forbidden.length > 0) {
    console.error('Forbidden copyleft licenses found in production dependencies:');
    for (const { dependency, license } of forbidden) {
      console.error(`  ${dependency}: ${license}`);
    }
    return 1;
  }

  console.log('Production dependency license policy passed.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reportPath = process.argv[2];
  if (!reportPath) {
    console.error('Usage: node scripts/check-production-licenses.mjs <license-report.json>');
    process.exit(2);
  }

  try {
    process.exit(checkLicenseReport(reportPath));
  } catch (error) {
    // An unreadable or malformed scanner report means the scan did not run;
    // treating it as clean recreates the assurance failure this gate prevents.
    console.error(`Unable to validate dependency licenses: ${error.message}`);
    process.exit(2);
  }
}
