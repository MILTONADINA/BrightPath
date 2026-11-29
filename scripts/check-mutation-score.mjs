#!/usr/bin/env node
// Masterpiece scorecard row A5 / INV-VERIFY-070: backend mutation-score gate.
//
//   node scripts/check-mutation-score.mjs            diff-scoped: allowlist ∩ changed vs merge-base(origin/dev)
//   node scripts/check-mutation-score.mjs --all      the whole allowlist
//   node scripts/check-mutation-score.mjs --all --record
//                                                    --all, then raise backend/.mutation-score-baseline.json to the
//                                                    measured values through the shared guarded helper
//                                                    (rise-only: refused if any score drops, a no-op when
//                                                    nothing rose, and the file must already exist: it is
//                                                    created by a reviewed commit, never by this mode)
//
// The gate, not Stryker, decides. It fails closed: an empty or missing allowlist,
// an allowlisted file that no longer exists, a removed allowlist entry, a missing
// or unparsable baseline, a missing/empty report, a mutated file with no report
// entry or no scoreable mutant, and any per-file score below its baseline.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compareRatioFloor, updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';

export const HIGH = 80;
export const LOW = 60;
export const MIN_ALLOWLIST = 5;
export const STRYKER_VERSION = '10.1.1';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND = path.join(ROOT, 'backend');
const ALLOWLIST = 'backend/mutation-allowlist.json';
const BASELINE = 'backend/.mutation-score-baseline.json';
const REPORT = path.join(BACKEND, 'reports/mutation/mutation.json');

export function allowlistSha256(files) {
  return createHash('sha256').update([...files].sort().join('\n')).digest('hex');
}

const detected = (c) => c.killed + c.timeout;
const valid = (c) => c.killed + c.timeout + c.survived + c.noCoverage;
export const scorePercent = (c) => Math.round((detected(c) / valid(c)) * 10000) / 100;
export const band = (score) => (score >= HIGH ? 'high' : score >= LOW ? 'mid' : 'low');

/** Per-file counts from a Stryker mutation-testing-elements report. */
export function summarizeReport(report, expected) {
  if (!report || typeof report !== 'object' || !report.files || typeof report.files !== 'object') {
    return { problems: ['report has no "files" object'], files: {}, survivors: [] };
  }
  if (Object.keys(report.files).length === 0) {
    return { problems: ['report is empty: it names no file'], files: {}, survivors: [] };
  }
  const problems = [];
  const files = {};
  const survivors = [];
  for (const file of expected) {
    const entry = report.files[file];
    if (!entry || !Array.isArray(entry.mutants)) {
      problems.push(`${file}: no report entry (the file was not mutated)`);
      continue;
    }
    const c = { killed: 0, timeout: 0, survived: 0, noCoverage: 0 };
    for (const m of entry.mutants) {
      if (m.status === 'Killed') c.killed++;
      else if (m.status === 'Timeout') c.timeout++;
      else if (m.status === 'Survived') c.survived++;
      else if (m.status === 'NoCoverage') c.noCoverage++;
      else if (m.status === 'Pending') problems.push(`${file}: mutant ${m.id} is still Pending`);
      if (m.status === 'Survived' || m.status === 'NoCoverage') {
        survivors.push({
          file,
          line: m.location?.start?.line ?? 0,
          status: m.status,
          mutator: m.mutatorName,
          replacement: m.replacement ?? '',
        });
      }
    }
    if (valid(c) === 0) {
      problems.push(`${file}: no scoreable mutant (killed+timeout+survived+noCoverage = 0)`);
      continue;
    }
    files[file] = { ...c, score: scorePercent(c) };
  }
  return { problems, files, survivors };
}

/** A score drops when detected/valid falls: exact integer cross-multiplication, no rounding. */
export function compareScores(current, baseline, label = 'baseline') {
  const problems = [];
  for (const [file, base] of Object.entries(baseline)) {
    const cur = current[file];
    if (!cur) continue;
    if (detected(cur) * valid(base) < detected(base) * valid(cur)) {
      problems.push(`${file}: score dropped to ${cur.score}% from ${label} ${base.score}%`);
    }
  }
  return problems;
}

/** Allowlist and baseline integrity. `baseline` may be null only when recording the first baseline. */
export function verifyIntegrity({ allowlist, baseline, exists, recording = false }) {
  const problems = [];
  const files = allowlist?.files;
  if (!Array.isArray(files) || files.length < MIN_ALLOWLIST) {
    return [`allowlist has ${Array.isArray(files) ? files.length : 'no'} files; floor is ${MIN_ALLOWLIST}`];
  }
  if (new Set(files).size !== files.length) problems.push('allowlist has duplicate entries');
  for (const f of files) {
    if (!exists(f)) problems.push(`${f}: allowlisted file no longer exists`);
  }
  for (const f of files) {
    const specs = allowlist.specs?.[f];
    if (!Array.isArray(specs) || specs.length === 0) problems.push(`${f}: allowlist names no spec for it`);
    else for (const sp of specs) if (!exists(sp)) problems.push(`${f}: spec ${sp} no longer exists`);
  }
  if (baseline === null || baseline === undefined) {
    if (!recording) problems.push('baseline is missing: run `--all --record` once');
    return problems;
  }
  if (!Array.isArray(baseline.allowlist) || typeof baseline.files !== 'object' || !baseline.files) {
    return [...problems, 'baseline is malformed (needs "allowlist" and "files")'];
  }
  if (allowlistSha256(baseline.allowlist) !== baseline.allowlistSha256) {
    problems.push('baseline allowlistSha256 does not match its own allowlist: baseline was edited by hand');
  }
  for (const f of baseline.allowlist) {
    if (!files.includes(f)) problems.push(`${f}: removed from the allowlist (it may only grow)`);
    if (!baseline.files[f]) problems.push(`${f}: baselined but has no baseline score`);
  }
  if (!recording) {
    for (const f of files) {
      if (!baseline.allowlist.includes(f)) problems.push(`${f}: allowlisted but not baselined: run \`--all --record\``);
    }
  }
  return problems;
}

/** allowlist ∩ changed; `changed` are repo-root-relative. */
export function selectFiles(allowlistFiles, changedRepoPaths) {
  const changed = new Set(changedRepoPaths.map((p) => p.replace(/^backend\//, '')));
  return allowlistFiles.filter((f) => changed.has(f));
}

export function buildBaseline({ allowlist, files, previous }) {
  const merged = { ...(previous?.files ?? {}), ...files };
  const list = [...new Set([...(previous?.allowlist ?? []), ...allowlist])].sort();
  return {
    _provenance:
      'Per-file mutation score of the allowlisted backend modules (row A5, INV-VERIFY-070), measured by scripts/check-mutation-score.mjs --all --record. A score may only rise; the allowlist may only grow.',
    stryker: STRYKER_VERSION,
    thresholds: { high: HIGH, low: LOW },
    allowlistSha256: allowlistSha256(list),
    allowlist: list,
    files: Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b))),
  };
}

export function formatTable(files) {
  const rows = ['file | score | band | killed | survived | no-coverage | timeout'];
  for (const [f, c] of Object.entries(files)) {
    rows.push(`${f} | ${c.score}% | ${band(c.score)} | ${c.killed} | ${c.survived} | ${c.noCoverage} | ${c.timeout}`);
  }
  rows.push(`bands: high >= ${HIGH}, low < ${LOW}`);
  return rows.join('\n');
}

/** The baseline as a rise-only ratio record for the shared ratchet helper. */
const ratios = (files) =>
  Object.fromEntries(
    Object.entries(files).map(([f, c]) => [f, { numerator: detected(c), denominator: valid(c) }]),
  );

/**
 * Raise the reviewed baseline to `files` through the shared guarded helper
 * (INV-VERIFY-038). The helper refuses a drop, reads the existing file, and
 * writes only when some score rose or a file was added.
 */
export function recordBaseline({ baselinePath, allowlistFiles, files }) {
  return updateShrinkOnlyRatchet({
    baselinePath,
    current: files,
    parseBaseline: (text) => {
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.allowlist) || !parsed.files || typeof parsed.files !== 'object') {
        throw new Error('needs "allowlist" and "files"');
      }
      return parsed;
    },
    compare: (current, previous) => compareRatioFloor(ratios(current), ratios(previous.files)),
    serialize: (current, previous) =>
      `${JSON.stringify(buildBaseline({ allowlist: allowlistFiles, files: current, previous }), null, 2)}\n`,
    label: 'mutation score baseline',
  });
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const git = (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });

function changedFiles() {
  const base = process.env.BP_MUTATION_BASE || git(['merge-base', 'HEAD', 'origin/dev']).stdout.trim();
  if (!base) throw new Error('cannot compute the merge base with origin/dev (fail closed)');
  const out = git(['diff', '--name-only', '--diff-filter=ACMR', base]);
  if (out.status !== 0) throw new Error(`git diff failed: ${out.stderr}`);
  return { base, files: out.stdout.split('\n').filter(Boolean) };
}

/** The baseline at the merge base must not be lowered by this branch. */
function baselineAtBase(base) {
  if (git(['cat-file', '-e', `${base}:${BASELINE}`]).status !== 0) return null;
  return JSON.parse(git(['show', `${base}:${BASELINE}`]).stdout);
}

function tslibDir() {
  const pnpm = path.join(ROOT, 'node_modules/.pnpm');
  const d = readdirSync(pnpm).find((n) => n.startsWith('tslib@2.8.1'));
  return d ? path.join(pnpm, d, 'node_modules') : '';
}

function runStryker(mutate, specs, concurrency) {
  if (existsSync(REPORT)) unlinkSync(REPORT);
  const gen = spawnSync('npx', ['prisma', 'generate'], { cwd: BACKEND, stdio: 'ignore' });
  if (gen.status !== 0) throw new Error('prisma generate failed');
  const r = spawnSync('npx', ['stryker', 'run', 'stryker.masterpiece.conf.mjs'], {
    cwd: BACKEND,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_OPTIONS: '--max-old-space-size=12288',
      BP_MUTATE: JSON.stringify(mutate),
      BP_SPECS: JSON.stringify([...new Set(specs)]),
      BP_MUTATION_CONCURRENCY: String(concurrency),
      NODE_PATH: tslibDir(),
    },
  });
  const generated = path.join(BACKEND, 'tsconfig.mutation.generated.json');
  if (existsSync(generated)) unlinkSync(generated);
  if (r.status !== 0) throw new Error(`stryker exited ${r.status}`);
  if (!existsSync(REPORT)) throw new Error('stryker wrote no report (fail closed)');
  return readJson(REPORT);
}

function finish({ problems, mutate, baseline, concurrency, record, allowlist }) {
  if (problems.length > 0 || mutate.length === 0) {
    problems.forEach((p) => console.error(`FAIL: ${p}`));
    if (mutate.length === 0) console.error('FAIL: nothing to mutate');
    return 1;
  }
  const summary = summarizeReport(runStryker(mutate, mutate.flatMap((f) => allowlist.specs[f]), concurrency), mutate);
  problems.push(...summary.problems);
  if (baseline) problems.push(...compareScores(summary.files, baseline.files));
  console.log(formatTable(summary.files));
  for (const s of summary.survivors) {
    console.log(`survivor: ${s.file}:${s.line} ${s.status} ${s.mutator} -> ${JSON.stringify(s.replacement)}`);
  }
  if (problems.length > 0) {
    problems.forEach((p) => console.error(`FAIL: ${p}`));
    return 1;
  }
  if (record) {
    const result = recordBaseline({
      baselinePath: path.join(ROOT, BASELINE),
      allowlistFiles: allowlist.files,
      files: summary.files,
    });
    console.log(result.changed ? `baseline raised: ${BASELINE}` : `baseline unchanged: ${BASELINE}`);
  }
  console.log('mutation score: PASS');
  return 0;
}

export async function main(argv) {
  const all = argv.includes('--all');
  const record = argv.includes('--record');
  const concurrency = Number((argv.find((a) => a.startsWith('--concurrency=')) ?? '=2').split('=')[1]);
  const allowlist = readJson(path.join(ROOT, ALLOWLIST));
  const baselinePath = path.join(ROOT, BASELINE);
  const baseline = existsSync(baselinePath) ? readJson(baselinePath) : null;
  const problems = verifyIntegrity({
    allowlist,
    baseline,
    exists: (f) => existsSync(path.join(BACKEND, f)),
    recording: record,
  });
  if (record && !baseline) {
    console.error('FAIL: --record raises an existing baseline; it never creates one (a reviewed commit adds the first)');
    return 1;
  }
  if (record) {
    return finish({ problems, mutate: allowlist.files, baseline, concurrency, record, allowlist });
  }
  const changed = changedFiles();
  const prev = baselineAtBase(changed.base);
  if (prev && baseline) {
    problems.push(...compareScores(baseline.files, prev.files, 'baseline at merge base'));
    for (const f of Object.keys(prev.files)) {
      if (!baseline.files[f]) problems.push(`${f}: baseline entry removed since the merge base`);
    }
  }
  const mutate = all ? allowlist.files : selectFiles(allowlist.files, changed.files);
  if (mutate.length === 0 && problems.length === 0) {
    console.log('mutation score: no allowlisted file changed');
    console.log(
      `mutation score: allowlist ${allowlist.files.length} files, sha256 ${allowlistSha256(allowlist.files)}, baseline intact`,
    );
    return 0;
  }
  return finish({ problems, mutate, baseline, concurrency, record, allowlist });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(`FAIL: ${e.message}`);
      process.exit(1);
    },
  );
}
