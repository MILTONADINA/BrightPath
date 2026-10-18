#!/usr/bin/env node
/**
 * Normalize the portal compiler's diagnostics into a content-addressed
 * multiset. Locations are deliberately excluded; moving an unchanged error
 * must not look new, while a new file/code/message identity must never hide
 * behind an equal scalar count.
 */
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compareIdentityDebt,
  compareScalarDebt,
  updateShrinkOnlyRatchetBundle,
} from './shrink-only-ratchet.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(SCRIPT_DIR, '..');
export const PORTAL_ROOT = resolve(REPO_ROOT, 'apps/portal');
export const BASELINE_MAGIC = '# portal-typecheck-diagnostics-v1';

function portablePath(value) {
  return value.replaceAll('\\', '/');
}

function normalizeFile(rawFile, repoRoot, portalRoot) {
  const absolute = isAbsolute(rawFile)
    ? resolve(rawFile)
    : resolve(portalRoot, rawFile);
  const repoRelative = portablePath(relative(repoRoot, absolute));
  return repoRelative.startsWith('../')
    ? `<external>/${portablePath(rawFile)}`
    : repoRelative;
}

function normalizeMessage(parts, repoRoot) {
  const portableRoot = portablePath(repoRoot);
  return portablePath(parts.join(' '))
    .replaceAll(portableRoot, '<repo>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parse complete `tsc --pretty false` diagnostics, including indented detail. */
export function parseTscDiagnostics(
  output,
  { repoRoot = REPO_ROOT, portalRoot = PORTAL_ROOT } = {},
) {
  const diagnostics = [];
  let pending = null;

  const flush = () => {
    if (!pending) return;
    diagnostics.push({
      file: pending.file,
      code: `TS${pending.code}`,
      message: normalizeMessage(pending.messageParts, repoRoot),
    });
    pending = null;
  };

  for (const line of output.split(/\r?\n/)) {
    const fileMatch = /^(.+)\(\d+,\d+\): error TS(\d+):\s*(.*)$/.exec(line);
    if (fileMatch) {
      flush();
      pending = {
        file: normalizeFile(fileMatch[1], repoRoot, portalRoot),
        code: fileMatch[2],
        messageParts: [fileMatch[3]],
      };
      continue;
    }
    const globalMatch = /^error TS(\d+):\s*(.*)$/.exec(line);
    if (globalMatch) {
      flush();
      pending = {
        file: '<global>',
        code: globalMatch[1],
        messageParts: [globalMatch[2]],
      };
      continue;
    }
    if (pending && /^\s+\S/.test(line)) pending.messageParts.push(line.trim());
  }
  flush();
  return diagnostics;
}

export function diagnosticDigest({ file, code, message }) {
  return createHash('sha256')
    .update(`${file}\0${code}\0${message}`)
    .digest('hex');
}

export function diagnosticMultiset(diagnostics) {
  const entries = new Map();
  for (const diagnostic of diagnostics) {
    const digest = diagnosticDigest(diagnostic);
    const previous = entries.get(digest);
    entries.set(digest, {
      count: (previous?.count ?? 0) + 1,
      diagnostic,
    });
  }
  return entries;
}

export function serializeBaseline(multiset) {
  const records = [...multiset.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([digest, entry]) => `${digest}\t${entry.count}`);
  return [
    BASELINE_MAGIC,
    '# sha256(repo-relative file + TS code + normalized full message) <tab> multiplicity',
    ...records,
    '',
  ].join('\n');
}

export function parseBaseline(text) {
  const lines = text.replaceAll('\r', '').split('\n');
  if (lines[0] !== BASELINE_MAGIC) {
    throw new Error(`diagnostic baseline is missing '${BASELINE_MAGIC}'`);
  }
  const counts = new Map();
  let previousDigest = '';
  for (const line of lines.slice(1)) {
    if (!line || line.startsWith('#')) continue;
    const match = /^([a-f0-9]{64})\t([1-9]\d*)$/.exec(line);
    if (!match) throw new Error(`invalid diagnostic baseline record: ${line}`);
    const count = Number(match[2]);
    if (!Number.isSafeInteger(count)) {
      throw new Error(`unsafe diagnostic multiplicity for ${match[1]}`);
    }
    if (match[1] <= previousDigest) {
      throw new Error('diagnostic baseline records must be unique and sorted');
    }
    previousDigest = match[1];
    counts.set(match[1], count);
  }
  return counts;
}

export function multisetTotal(multiset) {
  let total = 0;
  for (const entry of multiset.values()) {
    total += typeof entry === 'number' ? entry : entry.count;
  }
  return total;
}

export function newDiagnosticOccurrences(current, baseline) {
  const violations = [];
  for (const [digest, entry] of current) {
    const allowed = baseline.get(digest) ?? 0;
    if (entry.count > allowed) {
      violations.push({
        digest,
        added: entry.count - allowed,
        diagnostic: entry.diagnostic,
      });
    }
  }
  return violations;
}

function positiveInteger(value, label) {
  if (!/^\d+$/.test(value ?? '')) throw new Error(`${label} must be an integer`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`${label} is unsafe`);
  return parsed;
}

function scalarBaseline(text) {
  const records = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (records.length !== 1 || !/^\d+$/.test(records[0])) {
    throw new Error('expected exactly one non-negative integer record');
  }
  return positiveInteger(records[0], 'scalar baseline');
}

function diagnosticCounts(multiset) {
  return new Map(
    [...multiset].map(([digest, entry]) => [
      digest,
      typeof entry === 'number' ? entry : entry.count,
    ]),
  );
}

function compareDiagnosticDebt(current, baseline) {
  return compareIdentityDebt(diagnosticCounts(current), diagnosticCounts(baseline));
}

function validateRun(output, baselineFile, expectedBaseline, expectedCurrent) {
  const diagnostics = parseTscDiagnostics(output);
  if (diagnostics.length !== expectedCurrent) {
    throw new Error(
      `diagnostic parser found ${diagnostics.length}, shell counted ${expectedCurrent}`,
    );
  }
  const baseline = parseBaseline(readFileSync(baselineFile, 'utf8'));
  const baselineTotal = multisetTotal(baseline);
  if (baselineTotal !== expectedBaseline) {
    throw new Error(
      `diagnostic baseline totals ${baselineTotal}, scalar baseline is ${expectedBaseline}`,
    );
  }
  const current = diagnosticMultiset(diagnostics);
  const violations = newDiagnosticOccurrences(current, baseline);
  if (violations.length > 0) {
    const details = violations.slice(0, 10).map(({ added, diagnostic }) =>
      `NEW x${added} ${diagnostic.file} ${diagnostic.code}: ${diagnostic.message}`
    );
    throw new Error(
      `${violations.length} new diagnostic identity/multiplicity violation(s):\n${details.join('\n')}`,
    );
  }
  return { current, diagnostics };
}

function main() {
  const [mode, ...args] = process.argv.slice(2);
  // Buffer read, then decode: see scripts/stdin-read-encoding.test.mjs.
  const input = readFileSync(0).toString('utf8');

  const pairUpdate = mode === 'update-pair';
  const [baselineFile, scalarBaselineFile, baselineText, currentText] = pairUpdate
    ? args
    : [args[0], null, args[1], args[2]];
  if (!baselineFile) throw new Error('diagnostic baseline path is required');
  if (pairUpdate && !scalarBaselineFile) throw new Error('scalar baseline path is required');
  const expectedBaseline = positiveInteger(baselineText, 'baseline total');
  const expectedCurrent = positiveInteger(currentText, 'current total');
  const { current, diagnostics } = validateRun(
    input,
    baselineFile,
    expectedBaseline,
    expectedCurrent,
  );
  if (pairUpdate) {
    const transition = updateShrinkOnlyRatchetBundle({
      entries: [
        {
          baselinePath: baselineFile,
          current,
          parseBaseline,
          compare: compareDiagnosticDebt,
          serialize: (next) => serializeBaseline(next),
          label: 'portal diagnostic-identity baseline',
        },
        {
          baselinePath: scalarBaselineFile,
          current: diagnostics.length,
          parseBaseline: scalarBaseline,
          compare: compareScalarDebt,
          serialize: (next, _prior, original) => {
            const comments = original
              .split(/\r?\n/)
              .filter((line) => line.trimStart().startsWith('#'));
            return [`${next}`, ...comments, ''].join('\n');
          },
          label: 'portal scalar typecheck baseline',
        },
      ],
    });
    process.stdout.write(
      `portal typecheck baselines ${transition.changed ? 'tightened' : 'unchanged'} -> ${diagnostics.length}\n`,
    );
    return;
  }
  if (mode !== 'check') throw new Error(`unknown mode '${mode}'`);
  process.stdout.write(
    `portal diagnostic identities: ${diagnostics.length} occurrences, ${current.size} identities\n`,
  );
}

if (
  process.argv[1] &&
  realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    main();
  } catch (error) {
    console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
