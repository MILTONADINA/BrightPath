#!/usr/bin/env tsx
/**
 * Feature 41 FR-001..FR-003 repository check CLI.
 *
 *   npx tsx scripts/ux-journeys/check-journey-packages.ts \
 *     [--root <repo>] [--packages <dir>] [--matrices <dir>] \
 *     [--require-journey <journeyId>]... [--require-profile <profileId>]...
 *
 * Exit 0: every indexed record passes. Exit 1: at least one finding (each is
 * printed as one `FAIL <kind> ...` line naming the exact cell, element or
 * package). Exit 2: usage error.
 *
 * Not registered in ci-local-gates.sh: a gate needs a citing clause first.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CheckOptions,
  DEFAULT_MATRICES_DIR,
  DEFAULT_PACKAGES_DIR,
  formatFinding,
  runJourneyPackageCheck,
} from './journey-package-check.lib';

// The root package is ESM ("type": "module"): no __dirname / require.main.
const SCRIPT_PATH = fileURLToPath(import.meta.url);

const USAGE =
  'usage: check-journey-packages.ts [--root <repo>] [--packages <dir>] ' +
  '[--matrices <dir>] [--require-journey <id>]... [--require-profile <id>]...';

export function parseArgs(argv: readonly string[]): CheckOptions {
  const options: CheckOptions = {
    root: path.resolve(path.dirname(SCRIPT_PATH), '..', '..'),
    packagesDir: DEFAULT_PACKAGES_DIR,
    matricesDir: DEFAULT_MATRICES_DIR,
    requiredJourneys: [],
    requiredProfiles: [],
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`missing value for ${flag}`);
    }
    i += 1;
    switch (flag) {
      case '--root':
        options.root = path.resolve(value);
        break;
      case '--packages':
        options.packagesDir = value;
        break;
      case '--matrices':
        options.matricesDir = value;
        break;
      case '--require-journey':
        options.requiredJourneys!.push(value);
        break;
      case '--require-profile':
        options.requiredProfiles!.push(value);
        break;
      default:
        throw new Error(`unknown flag ${flag}`);
    }
  }
  return options;
}

export function main(argv: readonly string[]): number {
  let options: CheckOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n${USAGE}\n`);
    return 2;
  }
  const result = runJourneyPackageCheck(options);
  for (const finding of result.findings) {
    process.stdout.write(`${formatFinding(finding)}\n`);
  }
  const summary =
    `journey packages checked: ${result.packagesChecked}; ` +
    `profile matrices checked: ${result.matricesChecked}; ` +
    `findings: ${result.findings.length}`;
  process.stdout.write(`${result.findings.length ? 'FAILED' : 'OK'} ${summary}\n`);
  return result.findings.length > 0 ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === SCRIPT_PATH) {
  process.exitCode = main(process.argv.slice(2));
}
