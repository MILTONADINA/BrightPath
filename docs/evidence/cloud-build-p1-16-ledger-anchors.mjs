// Anchors for the P1#16 ledger test (cloud-build-p1-16-ledger.test.mjs).
//
// The ledger and its criteria map have one author, so agreeing with each other
// proves little. These rules check each row against what that author does not
// control: the classification and dated row record of earlier jobs, the
// evidence inventory and counts measured from the tree.
//
// Limit: they read words and numbers, not truth. A rewrite that reuses a row's
// words, keeps a negation and changes no number can still be false. Only a
// reviewer can judge that.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
export const json = (file) => JSON.parse(read(file));

export const CLASSIFICATION = 'docs/evidence/preflight-v1-classification-20261217.md';

/** The per-row class and gap cells of the classification. */
export const classified = new Map(
  read(CLASSIFICATION)
    .split('\n')
    .filter((line) => /^\| G\d\.\d \|/.test(line))
    .map((line) => {
      const cells = line.split('|').map((cell) => cell.trim());
      return [cells[1], { line, class: cells[5], missing: cells[7], also: cells[8] }];
    })
);

export const dated = json('docs/evidence/preflight-v1-rows-20261208.json').rows;
const inventory = read('docs/release/V1_PREFLIGHT_EVIDENCE.md').split('\n');

/** Cited files that no independent row source names, each read and accepted here. */
const ALSO_CITED = {
  'G0.3': 'docs/evidence/b85-backend-suite/README.md',
  'G0.4': 'docs/product/owner-decisions/OWNER-ARTIFACT-001.md',
  'G2.2': 'scripts/ci-local-gates.sh',
  'G2.6': 'scripts/run-r124-finance-postgres-regression.sh',
  'G3.3': 'backend/src/common/tenancy/G3.3.first-half-operations.spec.ts',
  'G4.2': 'backend/src/release-catalogue/release-catalogue-list-paging.census.spec.ts',
  'G5.2': 'apps/portal/src/tests/receipts/receipt-census.json',
  'G5.4': 'docs/product/owner-decisions/LB-07-SCHOOL-POLICY.md',
  'G5.8': 'apps/portal/src/lib/web-session/custody-quarantine.ts',
  'G6.1': 'docs/evidence/b85-backend-suite/README.md',
  'G6.4': 'backend/.assertion-free-spec-baseline',
  'G7.6': 'docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md',
};

export function receiptCounts() {
  const units = Object.values(json('apps/portal/src/tests/receipts/receipt-census.json').units);
  const residue = units.filter((unit) => unit.residue);
  return {
    units: units.length,
    residue: residue.length,
    unreviewed: residue.filter((unit) => unit.residue.includes('not yet reviewed')).length,
    reviewed: residue.filter((unit) => unit.residue.startsWith('Reviewed ')).length,
  };
}

function printed(command, args, pattern) {
  const run = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8' });
  const found = `${run.stdout}${run.stderr}`.match(pattern);
  return found ? found.slice(1).map(Number) : [];
}

const occurrences = (file, pattern) => (read(file).match(pattern) ?? []).length;

/** The numbers a row's gap text may state, in the order it states them. */
const MEASURED = {
  'G1.3': () => {
    const [, pending] = read(
      'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md'
    ).match(/Reconciled PENDING: (\d+)/);
    const receipt = read('docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md');
    const settled = /three first-school register cells/.test(receipt) ? 3 : 0;
    return [Number(pending), settled, Number(pending) - settled];
  },
  'G1.5': () =>
    printed(
      'python3',
      ['-B', 'docs/release/g1_5_stale_examples_check.py'],
      /unmarked stale examples: (\d+)/
    ),
  'G1.6': () => {
    const findings = read('backend/src/common/separation-of-duty.census.spec.ts')
      .split('const FINDINGS')[1]
      .split('\n];')[0];
    return [(findings.match(/\bid: /g) ?? []).length];
  },
  'G2.1': () => [
    read('backend/release-catalogue-unmapped.baseline').split('\n').filter(Boolean).length,
  ],
  'G4.1': () => [
    occurrences('backend/src/common/controller-dto-swagger-coverage.exceptions.json', /"DEBT/g),
  ],
  // A run result: the number is the recorded run, not a static count.
  'G4.2': () => {
    const run = json('docs/evidence/cloud-build-p1-16-report.json')
      .checks_run.join('\n')
      .match(/list-paging\.census\.spec\.ts -> (\d+) passed/);
    return run ? [Number(run[1]), Number(run[1])] : [];
  },
  'G5.2': () => {
    const count = receiptCounts();
    return [count.residue, count.units, count.unreviewed, count.reviewed];
  },
  // A requirement figure, taken from the classification's own gap cell.
  'G5.4': () => [Number(classified.get('G5.4').missing.match(/(\d+)-learner/)[1])],
  'G6.2': () =>
    printed(
      process.execPath,
      ['scripts/check-gate-mutation-proofs.mjs', '--list-unproven'],
      /(\d+) of (\d+) checker invocations/
    ),
  'G6.4': () => [Number(read('backend/.assertion-free-spec-baseline').split('\n')[0])],
  'G7.7': () => [json('scripts/masterpiece/state.json').known_open.length],
  'G8.1': () => [
    occurrences('scripts/masterpiece/state.json', /"status": "BINDING"/g),
    occurrences('scripts/masterpiece/state.json', /"status": "HYPOTHESIS"/g),
  ],
};

/** Numbers claimed by a gap text, leaving out dates, gate numbers and identifiers. */
const claimedNumbers = (text) =>
  (
    text
      .replace(/\d{4}-\d{2}-\d{2}/g, '')
      .replace(/\[\d+\]/g, '')
      .replace(/\b(?:[A-Z]+-)*[A-Z]+-?\d+(?:\.\d+)*\b/g, '')
      .match(/\d+/g) ?? []
  ).map(Number);

const SHORTFALL = /\b(no|not|only|open|unsigned|unmapped|unproven|unreviewed|still|cannot)\b/i;
const COMMON = new Set(['about', 'above', 'after', 'before', 'being', 'every', 'their', 'which']);

const words = (text) =>
  new Set(
    (text.toLowerCase().match(/[a-z]{5,}/g) ?? [])
      .filter((word) => !COMMON.has(word))
      .map((word) => word.replace(/(ing|ed|es|s)$/, ''))
  );

/** Every reason a row is not anchored outside its own author. */
export function anchorProblems(row, item) {
  const { id } = row;
  const problems = [];
  const record = dated.find((entry) => entry.id === id);
  const gap = classified.get(id);
  const sources = [
    gap.line,
    JSON.stringify(record),
    ...inventory.filter((line) => new RegExp(`^\\| ${id.replace('.', '\\.')} `).test(line)),
  ].join('\n');

  const [file, number] = row.at.split(':');
  const base = path.basename(file);
  const stem = base.replace(/\.[a-z]+$/, '');
  const line = fs.existsSync(path.join(ROOT, file))
    ? (read(file).split('\n')[Number(number) - 1] ?? '').trim()
    : '';
  // A README's name is not enough: the sources must give its folder too.
  const named =
    (file.includes('/') && sources.includes(file)) ||
    (base !== 'README.md' && sources.includes(base)) ||
    (stem.length >= 10 && sources.includes(stem)) ||
    (file === CLASSIFICATION && line === gap.line.trim()) ||
    ALSO_CITED[id] === file;
  if (!named) {
    problems.push(`${id}: no independent row source names ${file}`);
  }

  const needle = item.missing.contains.trim();
  if (!needle || (needle.length < 8 && needle !== line)) {
    problems.push(`${id}: the quoted text "${needle}" is too short to show anything`);
  }
  if (/^\|\s*G\d\.\d\s*\|?$/.test(needle)) {
    problems.push(`${id}: the quoted text is only the row's own id cell`);
  }

  if (['PENDING', 'FAIL'].includes(row.disposition) && !SHORTFALL.test(row.missing)) {
    problems.push(`${id}: the gap text states no shortfall`);
  }
  const independent = words(
    [gap.missing, gap.also, record.title, record.assessment, record.next_action].join(' ')
  );
  const shared = [...words(row.missing)].filter((word) => independent.has(word));
  if (shared.length < 2) {
    problems.push(`${id}: the gap text shares too little with the independent row sources`);
  }

  const measured = MEASURED[id]?.() ?? [];
  const claimed = claimedNumbers(row.missing);
  if (claimed.join(',') !== measured.join(',')) {
    problems.push(`${id}: states [${claimed}] where the tree measures [${measured}]`);
  }
  return problems;
}
