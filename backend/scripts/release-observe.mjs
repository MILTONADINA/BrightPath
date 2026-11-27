#!/usr/bin/env node
/**
 * Release build step for LB-06-F15 / RELEASE-AUTH-AC-001 (ADR-007 section 3).
 *
 * `npm run build` stays release-agnostic: a development build has no profile
 * and must not need an allowlist. This step measures the artifact that build
 * produced (`dist/release-artifact/release-artifact.entry.js`) against the
 * release allowlist the profile supplies, writes the observation into `dist/`
 * and fails when the registered route set or the published OpenAPI path set
 * differs from that allowlist.
 *
 * The allowlist is explicit and required. There is no default, no wildcard and
 * no fallback to the development inventory: invoked without `--allowlist-file`
 * this exits non-zero instead of observing anything.
 *
 * `scripts/check-release-catalogue.mjs --release-build --artifact <entry>`
 * measures the same artifact, so the release build and the catalogue gate can
 * never disagree about what was built.
 *
 * Usage:
 *   npm run release:observe -- --allowlist-file <allowlist.json>
 *     [--artifact <built-entry.js>] [--out <observation.json>]
 *     [--entries <release-catalogue.entries.ts>]
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { main as observe } from './emit-release-artifact-observation.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = resolve(SCRIPT_DIR, '..');
export const DEFAULT_ARTIFACT = resolve(
  BACKEND_ROOT,
  'dist/release-artifact/release-artifact.entry.js',
);
export const DEFAULT_OBSERVATION = resolve(
  BACKEND_ROOT,
  'dist/release-artifact-observation.json',
);
export const USAGE =
  'usage: node scripts/release-observe.mjs --allowlist-file <allowlist.json> ' +
  '[--artifact <built-entry.js>] [--out <observation.json>] ' +
  '[--entries <release-catalogue.entries.ts>]';

const VALUE_FLAGS = {
  '--allowlist-file': 'allowlistFile',
  '--artifact': 'artifact',
  '--out': 'out',
  '--entries': 'entries',
};

export function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const key = VALUE_FLAGS[flag];
    if (!key) throw new Error(`unknown argument: ${flag} (${USAGE})`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`missing value for ${flag}`);
    }
    args[key] = value;
    index += 1;
  }
  return args;
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.allowlistFile === undefined) {
    throw new Error(`MISSING_ALLOWLIST_FILE (${USAGE})`);
  }
  const allowlistFile = resolve(args.allowlistFile);
  if (!existsSync(allowlistFile)) {
    throw new Error(`MISSING_ALLOWLIST_FILE:${allowlistFile}`);
  }
  const artifact = resolve(args.artifact ?? DEFAULT_ARTIFACT);
  if (!existsSync(artifact)) {
    throw new Error(
      `MISSING_BUILT_RELEASE_ARTIFACT:${artifact} (run npm run build first)`,
    );
  }
  const out = resolve(args.out ?? DEFAULT_OBSERVATION);
  mkdirSync(dirname(out), { recursive: true });
  const emitterArgs = [
    '--artifact',
    artifact,
    '--allowlist-file',
    allowlistFile,
    '--out',
    out,
  ];
  if (args.entries !== undefined)
    emitterArgs.push('--entries', resolve(args.entries));
  const code = await observe(emitterArgs);
  process.stdout.write(
    `release-observe: artifact=${artifact} observation=${out} admitted=${code === 0}\n`,
  );
  return code;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (error) => {
      process.stderr.write(
        `release-observe: ERROR ${error instanceof Error ? error.message : String(error)}\n`,
      );
      process.exitCode = 1;
    },
  );
}
