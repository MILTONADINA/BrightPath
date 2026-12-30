#!/usr/bin/env node
// Masterpiece scorecard row A5 / INV-VERIFY-070: backend mutation-score gate.
//
//   node scripts/check-mutation-score.mjs            diff-scoped: allowlist ∩ changed vs merge-base(origin/dev)
//   node scripts/check-mutation-score.mjs --all      the whole allowlist
//   node scripts/check-mutation-score.mjs --selftest INV-VERIFY-001 mutation proof: hostile report, baseline
//                                                    and allowlist fixtures in a temp dir it must reject, plus
//                                                    clean ones it must accept; runs no Stryker and no git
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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

/** Read a Stryker report, failing closed on a missing, empty or unparsable file. */
export function readReport(p) {
  if (!existsSync(p)) throw new Error('stryker wrote no report (fail closed)');
  const text = readFileSync(p, 'utf8');
  if (text.trim() === '') throw new Error('stryker report is empty (fail closed)');
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`stryker report is not JSON (fail closed): ${e.message}`);
  }
}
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
  return readReport(REPORT);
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

const mutants = (statuses) => ({ mutants: statuses.map((status, id) => ({ id: String(id), status })) });
const counts = (killed, survived) => ({ killed, timeout: 0, survived, noCoverage: 0, score: scorePercent({ killed, timeout: 0, survived, noCoverage: 0 }) });

/** Classify hostile and clean fixtures written to a temp dir; non-zero on any misclassification. */
export function selftest() {
  const dir = mkdtempSync(path.join(process.env.TMPDIR || tmpdir(), 'mutation-score-selftest-'));
  const results = [];
  const check = (name, ok) => {
    results.push(ok);
    if (!ok) console.error(`SELFTEST FAIL: ${name}`);
  };
  const rejects = (problems, re) => problems.length > 0 && problems.some((p) => re.test(p));
  const throws = (fn, re) => {
    try {
      fn();
      return false;
    } catch (e) {
      return re.test(e.message);
    }
  };
  try {
    const write = (rel, body) => {
      const p = path.join(dir, rel);
      mkdirSync(path.dirname(p), { recursive: true });
      writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body));
      return p;
    };
    const files = ['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts', 'src/e.ts'];
    for (const f of files) write(`backend/${f}`, 'export {};\n');
    for (const f of files) write(`backend/${f.replace('.ts', '.spec.ts')}`, 'test;\n');
    const allowlist = { files, specs: Object.fromEntries(files.map((f) => [f, [f.replace('.ts', '.spec.ts')]])) };
    const scores = Object.fromEntries(files.map((f) => [f, counts(8, 2)]));
    const baseline = buildBaseline({ allowlist: files, files: scores, previous: null });
    const exists = (f) => existsSync(path.join(dir, 'backend', f));
    const integrity = (over = {}) => verifyIntegrity({ allowlist, baseline, exists, ...over });
    const report = (entries) => readReport(write('report.json', { files: entries }));
    const full = Object.fromEntries(files.map((f) => [f, mutants(['Killed', 'Killed', 'Killed', 'Killed', 'Survived'])]));

    // Clean cases it must accept.
    check('clean: intact allowlist and baseline', integrity().length === 0);
    const clean = summarizeReport(report(full), files);
    check('clean: complete report summarizes', clean.problems.length === 0 && Object.keys(clean.files).length === 5);
    check('clean: a raised score passes the baseline', compareScores(clean.files, baseline.files).length === 0);
    check('clean: an equal score passes the baseline', compareScores(scores, baseline.files).length === 0);
    check('clean: Timeout counts as detected', summarizeReport({ files: { [files[0]]: mutants(['Timeout']) } }, [files[0]]).files[files[0]]?.score === 100);

    // Score below the floor (the baseline) — it must reject.
    const low = summarizeReport(
      report({ ...full, [files[0]]: mutants(['Killed', 'Survived', 'NoCoverage', 'Survived']) }),
      files,
    );
    check('rejects a score below its baseline', rejects(compareScores(low.files, baseline.files), /src\/a\.ts: score dropped/));
    check('rejects a one-mutant sub-percent drop', rejects(compareScores({ x: counts(800, 201) }, { x: counts(800, 200) }), /dropped/));
    check('rejects a baseline lowered since the merge base', rejects(compareScores({ x: counts(1, 9) }, { x: counts(8, 2) }, 'baseline at merge base'), /merge base/));

    // Missing or malformed score report.
    check('rejects a missing report', throws(() => readReport(path.join(dir, 'absent.json')), /no report/));
    check('rejects an empty report file', throws(() => readReport(write('empty.json', '  \n')), /empty/));
    check('rejects an unparsable report', throws(() => readReport(write('bad.json', '{"files": {')), /not JSON/));
    check('rejects a report with no files object', rejects(summarizeReport(readReport(write('nofiles.json', { schemaVersion: '1' })), files).problems, /no "files"/));
    check('rejects a null report', rejects(summarizeReport(null, files).problems, /no "files"/));
    check('rejects a report naming no file', rejects(summarizeReport(report({}), files).problems, /empty/));
    const partial = { ...full };
    delete partial[files[1]];
    check('rejects a mutated file with no report entry', rejects(summarizeReport(report(partial), files).problems, /src\/b\.ts: no report entry/));
    check('rejects a file with no scoreable mutant', rejects(summarizeReport(report({ ...full, [files[2]]: mutants(['Ignored', 'CompileError']) }), files).problems, /no scoreable mutant/));
    check('rejects a Pending mutant', rejects(summarizeReport(report({ ...full, [files[3]]: mutants(['Killed', 'Pending']) }), files).problems, /Pending/));

    // Allowlist and baseline integrity.
    check('rejects an allowlist below the floor', rejects(integrity({ allowlist: { files: files.slice(0, 4), specs: allowlist.specs } }), /floor is 5/));
    check('rejects a missing allowlist', rejects(integrity({ allowlist: null }), /floor is 5/));
    check('rejects a missing baseline', rejects(integrity({ baseline: null }), /baseline is missing/));
    check('rejects a malformed baseline', rejects(integrity({ baseline: { files: {} } }), /malformed/));
    check('rejects a hand-edited baseline hash', rejects(integrity({ baseline: { ...baseline, allowlistSha256: '0'.repeat(64) } }), /edited by hand/));
    check('rejects a baselined file with no score', rejects(integrity({ baseline: { ...baseline, files: { ...scores, [files[4]]: undefined } } }), /no baseline score/));
    const grown = [...files, 'src/f.ts'];
    write('backend/src/f.ts', 'export {};\n');
    const grownSpecs = { ...allowlist.specs, 'src/f.ts': ['src/a.spec.ts'] };
    check('rejects an allowlisted file that is not baselined', rejects(integrity({ allowlist: { files: grown, specs: grownSpecs } }), /src\/f\.ts: allowlisted but not baselined/));
    const shrunkBase = buildBaseline({ allowlist: grown, files: { ...scores, 'src/f.ts': counts(1, 1) }, previous: null });
    check('rejects a removed allowlist entry', rejects(integrity({ baseline: shrunkBase }), /src\/f\.ts: removed from the allowlist/));
    check('rejects duplicate allowlist entries', rejects(integrity({ allowlist: { files: [...files, files[0]], specs: allowlist.specs } }), /duplicate/));
    check('rejects an allowlisted file that no longer exists', rejects(integrity({ exists: (f) => f !== files[2] && exists(f) }), /src\/c\.ts: allowlisted file no longer exists/));
    check('rejects an allowlisted file with no spec', rejects(integrity({ allowlist: { files, specs: { ...allowlist.specs, [files[0]]: [] } } }), /names no spec/));
    check('rejects a spec that no longer exists', rejects(integrity({ allowlist: { files, specs: { ...allowlist.specs, [files[0]]: ['src/gone.spec.ts'] } } }), /spec src\/gone\.spec\.ts no longer exists/));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const failed = results.filter((ok) => !ok).length;
  if (failed > 0) {
    console.error(`FAIL: mutation-score selftest (${failed}/${results.length} misclassified)`);
    return 1;
  }
  console.log(`PASS: mutation-score selftest (${results.length} cases)`);
  return 0;
}

export async function main(argv) {
  if (argv.includes('--selftest')) return selftest();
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
