#!/usr/bin/env node
/**
 * INV-TRUTH-027 — portal floating-promise / misused-promise RATCHET.
 *
 * `@typescript-eslint/no-floating-promises` and `no-misused-promises` are
 * enforced on the backend by `lint:ci --max-warnings=0`; the portal carried
 * 1,931 unhandled-promise sites and no rule, so an unhandled rejection was a
 * silent UI failure. The portal ESLint config now enables both rules
 * (type-aware, production `src/` only). This gate holds the existing debt:
 *
 *   - it runs the portal ESLint config over apps/portal/src and keeps ONLY
 *     findings of those two rules (inline `eslint-disable` is ignored, so a
 *     suppression comment cannot hide a site);
 *   - each finding is fingerprinted as file + rule + normalized source line
 *     text (never a line number), and the fingerprints form a multiset;
 *   - the multiset must be a sub-multiset of
 *     apps/portal/.floating-promises-baseline.json. Fixing one site can never
 *     pay for a new one, and moving code does not churn the baseline;
 *   - `--update` only tightens (shared shrink-only maintenance transition).
 *
 * A type-aware rule whose type information failed to load reports nothing, so
 * the gate also fails on any fatal/rule-less message and below a file floor
 * (INV-VERIFY-002). `--selftest` proves, in a temp copy with its own config,
 * that a planted floating promise is detected, that the gate fails on it,
 * that it passes once restored, and that moving a site does not change its
 * identity.
 *
 * Usage:
 *   node scripts/portal-floating-promises-ratchet.mjs
 *   node scripts/portal-floating-promises-ratchet.mjs --update
 *   node scripts/portal-floating-promises-ratchet.mjs --selftest
 */
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  compareIdentityDebt,
  updateShrinkOnlyRatchet,
} from './shrink-only-ratchet.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, '..');
const PORTAL = join(REPO_ROOT, 'apps/portal');
const BASELINE_FILE = join(PORTAL, '.floating-promises-baseline.json');
const RULES = Object.freeze([
  '@typescript-eslint/no-floating-promises',
  '@typescript-eslint/no-misused-promises',
]);
const ALGORITHM = 'file-rule-normalized-line-text-multiset-v1';
/** A lint that walks nothing reports zero sites; see check-gate-floors.mjs. */
const MIN_LINTED_FILES = 1000;

const normalize = (text) => text.replace(/\s+/g, ' ').trim();
const identityOf = (file, rule, text) => JSON.stringify([file, rule, text]);

/**
 * Run the portal ESLint config in `cwd` and return the multiset of findings
 * for RULES. Throws on anything that would make a clean result untrustworthy.
 */
export function measure({ cwd, target, minFiles, label }) {
  const out = join(mkdtempSync(join(tmpdir(), 'fp-eslint-')), 'report.json');
  const run = spawnSync(
    join(PORTAL, 'node_modules/.bin/eslint'),
    ['--no-inline-config', '--no-warn-ignored', '-f', 'json', '-o', out, target],
    {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=8192' },
      maxBuffer: 1 << 28,
    },
  );
  if (run.status !== 0 && run.status !== 1) {
    throw new Error(
      `${label}: eslint exited ${run.status} (scan did not run): ${(run.stderr || '').slice(0, 800)}`,
    );
  }
  const report = JSON.parse(readFileSync(out, 'utf8'));
  rmSync(dirname(out), { recursive: true, force: true });
  if (report.length < minFiles) {
    throw new Error(
      `${label}: eslint linted only ${report.length} files (expected >= ${minFiles}); a shrunken walk reports 0 sites for the wrong reason`,
    );
  }
  const counter = new Map();
  const sample = new Map();
  let total = 0;
  for (const file of report) {
    const path = relative(REPO_ROOT, file.filePath).split(sep).join('/');
    const lines = file.messages.length
      ? readFileSync(file.filePath, 'utf8').split('\n')
      : [];
    for (const message of file.messages) {
      if (message.fatal || !message.ruleId) {
        if (message.fatal) {
          throw new Error(`${label}: fatal lint message in ${path}: ${message.message}`);
        }
        continue;
      }
      if (!RULES.includes(message.ruleId)) continue;
      const text = normalize(lines[message.line - 1] ?? '');
      if (!text) throw new Error(`${label}: empty source line for ${path}:${message.line}`);
      const identity = identityOf(path, message.ruleId, text);
      counter.set(identity, (counter.get(identity) ?? 0) + 1);
      if (!sample.has(identity)) sample.set(identity, `${path}:${message.line}`);
      total += 1;
    }
  }
  return { counter, sample, total, files: report.length };
}

function parseBaseline(text) {
  const manifest = JSON.parse(text);
  if (
    manifest?.version !== 1 ||
    manifest.algorithm !== ALGORITHM ||
    !Array.isArray(manifest.entries)
  ) {
    throw new Error('unsupported floating-promises baseline manifest');
  }
  const counter = new Map();
  for (const entry of manifest.entries) {
    const { file, rule, text: line, count } = entry ?? {};
    if (
      typeof file !== 'string' || !RULES.includes(rule) ||
      typeof line !== 'string' || !line ||
      !Number.isSafeInteger(count) || count <= 0
    ) {
      throw new Error(`invalid baseline entry ${JSON.stringify(entry)}`);
    }
    const identity = identityOf(file, rule, line);
    if (counter.has(identity)) throw new Error(`duplicate baseline entry ${identity}`);
    counter.set(identity, count);
  }
  const sum = [...counter.values()].reduce((a, b) => a + b, 0);
  if (manifest.total !== sum) {
    throw new Error(`baseline total ${manifest.total} does not match its entries (${sum})`);
  }
  return counter;
}

export function serializeBaseline(counter) {
  const entries = [...counter.entries()]
    .map(([identity, count]) => {
      const [file, rule, text] = JSON.parse(identity);
      return { file, rule, text, count };
    })
    .sort((a, b) =>
      a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule) || a.text.localeCompare(b.text));
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  return `${JSON.stringify({ version: 1, algorithm: ALGORITHM, rules: RULES, total, entries }, null, 2)}\n`;
}

const compare = (current, baseline) => compareIdentityDebt(current, baseline);

function selftest() {
  const root = mkdtempSync(join(tmpdir(), 'fp-selftest-'));
  try {
    mkdirSync(join(root, 'src'));
    for (const name of ['eslint.config.js', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.eslint.json', 'tsconfig.node.json']) {
      copyFileSync(join(PORTAL, name), join(root, name));
    }
    symlinkSync(join(PORTAL, 'node_modules'), join(root, 'node_modules'));
    const clean =
      'export async function work(): Promise<number> { return 1; }\n' +
      'export async function caller(): Promise<number> {\n  return await work();\n}\n';
    const planted = `${clean}export function leaks(): void {\n  work();\n}\n`;
    const file = join(root, 'src/sample.ts');
    const run = () => measure({ cwd: root, target: 'src', minFiles: 1, label: 'selftest' });
    const verdict = (current, baseline) => compare(current.counter, baseline).regressions;

    writeFileSync(file, clean);
    const base = run();
    if (base.total !== 0) throw new Error(`clean sample reported ${base.total} sites`);

    writeFileSync(file, planted);
    const hit = run();
    if (hit.total !== 1) throw new Error(`planted floating promise reported ${hit.total} sites, wanted 1`);
    if (verdict(hit, base.counter).length === 0) {
      throw new Error('gate did not fail on a planted floating promise');
    }
    console.log('selftest: planted floating promise -> gate FAILS (as planted)');

    writeFileSync(file, clean);
    if (verdict(run(), base.counter).length !== 0) {
      throw new Error('gate failed after the plant was restored');
    }
    console.log('selftest: restored -> gate PASSES');

    // Debt paid in one place must not fund a new site elsewhere.
    writeFileSync(file, planted);
    const debt = run();
    writeFileSync(file, `${clean}export function other(): void {\n  work();\n  work();\n}\n`);
    if (verdict(run(), debt.counter).length === 0) {
      throw new Error('a new site was allowed to replace an old one');
    }
    // Moving a baselined site (line numbers shift) must not read as new debt.
    writeFileSync(file, `\n\n// moved\n${planted}`);
    if (verdict(run(), debt.counter).length !== 0) {
      throw new Error('shifting line numbers changed the fingerprint');
    }
    console.log('selftest: replacement fails, line shift is stable');

    // The baseline serializer must round-trip through the production parser.
    const roundTrip = parseBaseline(serializeBaseline(debt.counter));
    const diff = compare(debt.counter, roundTrip);
    if (diff.regressions.length || diff.improvements.length) {
      throw new Error('baseline serialization does not round-trip');
    }
    console.log('PASS: floating-promises ratchet selftest');
  } finally {
    try {
      unlinkSync(join(root, 'node_modules'));
    } catch {
      /* link was never created */
    }
    rmSync(root, { recursive: true, force: true });
  }
}

function main() {
  const mode = process.argv[2];
  if (mode !== undefined && mode !== '--update' && mode !== '--selftest') {
    console.error(`FAIL: unknown argument ${mode}\nUsage: node ${process.argv[1]} [--update|--selftest]`);
    process.exit(1);
  }
  if (mode === '--selftest') {
    selftest();
    return;
  }
  if (!existsSync(BASELINE_FILE)) {
    console.error(`FAIL: ${relative(REPO_ROOT, BASELINE_FILE)} is missing; the ratchet cannot be evaluated.`);
    process.exit(1);
  }
  const current = measure({ cwd: PORTAL, target: 'src', minFiles: MIN_LINTED_FILES, label: 'portal' });
  const baseline = parseBaseline(readFileSync(BASELINE_FILE, 'utf8'));
  const baselineTotal = [...baseline.values()].reduce((a, b) => a + b, 0);
  console.log(
    `portal floating promises: ${current.total} sites / ${current.counter.size} fingerprints ` +
      `over ${current.files} linted files (baseline ${baselineTotal} / ${baseline.size})`,
  );
  const verdict = compare(current.counter, baseline);
  if (verdict.regressions.length > 0) {
    console.error('FAIL: new floating/misused promise sites (removed sites cannot offset them):');
    const seen = new Map();
    let shown = 0;
    for (const [identity, count] of current.counter) {
      if (count <= (baseline.get(identity) ?? 0) || shown >= 40) continue;
      console.error(`  ${current.sample.get(identity)}  ${JSON.parse(identity)[1]}  ${JSON.parse(identity)[2].slice(0, 100)}`);
      seen.set(identity, true);
      shown += 1;
    }
    process.exit(1);
  }
  if (mode === '--update') {
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE_FILE,
      current: current.counter,
      parseBaseline,
      compare,
      serialize: (counter) => serializeBaseline(counter),
      label: 'portal floating-promises baseline',
    });
    console.log(`baseline ${transition.changed ? 'tightened' : 'unchanged'} -> ${current.total} sites`);
    return;
  }
  console.log(
    verdict.improvements.length > 0
      ? 'PASS (improved — tighten with: node scripts/portal-floating-promises-ratchet.mjs --update)'
      : 'PASS',
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
