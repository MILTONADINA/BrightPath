// INV-VERIFY-050 regression: the local runner image carries every tool the
// Local gates preflight demands that the Local gates job does not install itself.
//
// Job 154858428544 (c3de3d9e88) stopped before gate [1] because the image had no
// java ([27]), no lua/luajit ([71]) and no trivy 0.77.0 ([81]). The demanded list
// is derived by RUNNING scripts/ci-local-gates-preflight.sh with an empty tool
// PATH (the way its own selftest does) and reading the tools it names, so a new
// preflight requirement without an image or workflow update fails here. A
// job-installed dart/flutter passes only at the pin setup-flutter.sh enforces,
// and the job's history requirement (fetch-depth: 0, no depth-limited fetch)
// is asserted directly, not only through the reviewed job digest.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { mkdtempSync } from '../test-temp-root.mjs';

const PREFLIGHT = 'scripts/ci-local-gates-preflight.sh';
const DOCKERFILE = 'scripts/ops/runner/Dockerfile';
const WORKFLOW = '.github/workflows/code-quality-gates.yml';
const JOB = 'local-gates-mirror';

const SETUP_FLUTTER = 'scripts/ci/setup-flutter.sh';
const FVMRC = 'apps/flutter/.fvmrc';
const DART_PIN_FILE = 'scripts/mobile-dart-sdk.sh';

// scripts/ci/setup-flutter.sh, run with no argument, installs the FVMRC Flutter
// and fails closed unless that SDK reports exactly it and bundles exactly the
// DART_PIN_FILE Dart (behaviour proven in scripts/ci/setup-flutter.test.mjs).
// Here: the demanded version must be that pin, and the script must still make
// both run-time comparisons against those default files.
const SETUP_FLUTTER_STEP = /\n {8}run: bash scripts\/ci\/setup-flutter\.sh\n/;
function setupFlutterVersion(tool, v, ctx) {
  const src = ctx.setupFlutter;
  if (tool === 'flutter') {
    const pin = /"flutter"\s*:\s*"([^"]+)"/.exec(ctx.fvmrc)?.[1];
    if (v !== pin) return `the demanded ${v} is not the ${FVMRC} pin ${pin} that ${SETUP_FLUTTER} installs`;
    if (!src.includes(`FVMRC="\${1:-$REPO_ROOT/${FVMRC}}"`)) return `${SETUP_FLUTTER} no longer defaults to ${FVMRC}`;
    if (!src.includes('[ "$REPORTED" = "$PIN" ] || die')) return `${SETUP_FLUTTER} no longer compares the reported Flutter to the pin`;
    return null;
  }
  const pin = /^DART_VERSION="([^"]+)"/m.exec(ctx.dartPinSource)?.[1];
  if (v !== pin) return `the demanded ${v} is not the ${DART_PIN_FILE} DART_VERSION ${pin} that ${SETUP_FLUTTER} compares`;
  if (!src.includes(`DART_PIN_FILE="\${SETUP_FLUTTER_DART_PIN_FILE:-$REPO_ROOT/${DART_PIN_FILE}}"`)) {
    return `${SETUP_FLUTTER} no longer defaults its Dart pin to ${DART_PIN_FILE}`;
  }
  if (!src.includes('[ "$DART_REPORTED" = "$DART_PIN" ] || die')) return `${SETUP_FLUTTER} no longer compares the bundled Dart to the pin`;
  return null;
}

// Tools the Local gates job installs in its own steps, each with the exact step
// text that provides it and, where the preflight compares a version, a check
// that returns null when that version is proven installed (else the problem).
// Anything else the preflight demands must be in the image's build-time
// gate-tool check.
const JOB_PROVIDED = {
  pnpm: { step: /uses: pnpm\/action-setup@[0-9a-f]{40}/ },
  deno: {
    step: /uses: denoland\/setup-deno@[0-9a-f]{40}/,
    version: (v, ctx) => (jobBlock(ctx.workflow).includes(`deno-version: v${v}`) ? null : 'the job pins another deno-version'),
  },
  dart: { step: SETUP_FLUTTER_STEP, version: (v, ctx) => setupFlutterVersion('dart', v, ctx) },
  flutter: { step: SETUP_FLUTTER_STEP, version: (v, ctx) => setupFlutterVersion('flutter', v, ctx) },
  semgrep: { step: /semgrep-venv\/bin\/pip" install --quiet semgrep/ },
};

// Run the preflight with only the shell utilities it uses itself; every tool it
// then reports as "not on PATH" is a tool some later gate needs.
export function preflightReport(script = PREFLIGHT) {
  const bin = mkdtempSync(join(tmpdir(), 'bp-gate-tools-'));
  for (const t of ['bash', 'env', 'awk', 'tr', 'head', 'cut', 'grep', 'mktemp', 'rm', 'cat']) {
    const found = spawnSync('bash', ['-c', `command -v ${t}`], { encoding: 'utf8' }).stdout.trim();
    if (found) symlinkSync(found, join(bin, t));
  }
  const r = spawnSync(join(bin, 'bash'), [resolve(script)], { env: { PATH: bin }, encoding: 'utf8' });
  return `${r.stdout}${r.stderr}`;
}

export function demandedTools(report) {
  const tools = [];
  for (const m of report.matchAll(/^ {2}- ([a-z0-9]+(?: or [a-z0-9]+)*)(?: ([0-9][0-9A-Za-z.+-]*|\?))? not on PATH — /gm)) {
    tools.push({ names: m[1].split(' or '), version: m[2] && m[2] !== '?' ? m[2] : null });
  }
  return tools;
}

function jobBlock(workflow) {
  const start = workflow.indexOf(`\n  ${JOB}:\n`);
  assert.ok(start >= 0, `${WORKFLOW} has no ${JOB} job`);
  const rest = workflow.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[a-z][a-z0-9-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

// One line per instruction, continuations joined and runs of spaces collapsed.
const instructions = (dockerfile) => dockerfile.replace(/\\\n\s*/g, ' ').replace(/ {2,}/g, ' ');

function imageGateTools(dockerfile) {
  const joined = instructions(dockerfile);
  const m = /^RUN for t in ([a-z0-9 ]+); do command -v "\$t" >\/dev\/null \|\| \{ echo "gate tool missing from the image: \$t" >&2; exit 1; \}; done/m.exec(joined);
  return m ? new Set(m[1].trim().split(/\s+/)) : new Set();
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function provenanceProblems(ctx) {
  const { report, preflightSource, dockerfile, workflow } = ctx;
  const errors = [];
  const demanded = demandedTools(report);
  if (demanded.length < 15) errors.push(`preflight named only ${demanded.length} tools; the derivation is vacuous`);
  const image = imageGateTools(dockerfile);
  if (image.size === 0) errors.push('Dockerfile has no build-time gate-tool check');
  const job = jobBlock(workflow);
  for (const { names, version } of demanded) {
    const fromJob = names.find((n) => JOB_PROVIDED[n]);
    if (fromJob) {
      const p = JOB_PROVIDED[fromJob];
      if (!p.step.test(job)) errors.push(`${fromJob}: the ${JOB} job no longer has the step that provides it`);
      const why = version && (p.version ? p.version(version, ctx) : 'nothing proves its version');
      if (why) errors.push(`${fromJob} ${version}: the ${JOB} job does not install the version the preflight compares (${why})`);
      continue;
    }
    const inImage = names.find((n) => image.has(n));
    if (!inImage) {
      errors.push(`${names.join(' or ')}: the preflight demands it but neither the image's gate-tool check nor the ${JOB} job provides it`);
      continue;
    }
    if (version && !new RegExp(`\\[ "\\$\\(${escape(inImage)} [^\\n]*" = "${escape(version)}" \\]`).test(dockerfile)) {
      errors.push(`${inImage} ${version}: the image build does not compare the exact version the preflight demands`);
    }
  }
  // Checks the preflight makes outside the "not on PATH" list.
  for (const m of preflightSource.matchAll(/PATH=(\/usr\/bin:\/bin:\/usr\/sbin:\/sbin) command -v ([a-z0-9]+)/g)) {
    if (!dockerfile.includes(`PATH=${m[1]} command -v ${m[2]} >/dev/null`)) {
      errors.push(`${m[2]}: the preflight requires it in a system directory; the image build does not check that`);
    }
  }
  if (preflightSource.includes('docker compose version') && !/&& docker compose version >\/dev\/null/.test(dockerfile)) {
    errors.push('docker compose v2: the preflight requires it; the image build does not check it');
  }
  return errors;
}

export function imageHygieneProblems(dockerfile) {
  const errors = [];
  const runs = instructions(dockerfile).split('\n').filter((l) => l.startsWith('RUN '));
  for (const run of runs) {
    if (/\btar\b[^&]*\s-x/.test(run) && !/\btar --no-same-owner -x/.test(run)) {
      errors.push(`tar extraction keeps the archive's owner (job uid 1001 for trivy): ${run.slice(0, 80)}`);
    }
    if (/\bapt-get install\b/.test(run) && !/&& apt-get clean && find \/var\/lib\/apt\/lists -type f -delete/.test(run)) {
      errors.push(`apt install without list cleanup in the same layer: ${run.slice(0, 80)}`);
    }
    if (/\bcurl\b[^&]*-o (\S+)/.test(run)) {
      const file = /\bcurl\b[^&]*-o (\S+)/.exec(run)[1];
      if (!run.includes(`| sha256sum -c -`) || !run.includes(file)) errors.push(`download without a SHA-256 check: ${file}`);
      const arch = (a) => new RegExp(`${a}\\) [a-z]+_arch=[A-Za-z0-9]+; [a-z]+_sha=[0-9a-f]{64} ;;`).test(run);
      if (!arch('arm64') || !arch('amd64')) {
        errors.push(`download without per-architecture checksums (arm64 and amd64): ${file}`);
      }
    }
  }
  const users = [...dockerfile.matchAll(/^USER (.+)$/gm)];
  if (users.at(-1)?.[1] !== '1001:121') errors.push('final USER is not 1001:121');
  const check = dockerfile.indexOf('RUN for t in ');
  if (check < 0 || check > dockerfile.lastIndexOf('\nUSER ')) errors.push('gate-tool check must run before the final USER');
  if (check >= 0 && check < dockerfile.indexOf('trivy_')) errors.push('gate-tool check must follow the last tool install');
  return errors;
}

// The job's checkout must stay full-history, and no later fetch may pass a
// depth option (a depth-limited fetch into a full clone writes .git/shallow).
export function historyProblems(workflow) {
  const job = jobBlock(workflow);
  const errors = [];
  const checkout = /\n {6}- uses: actions\/checkout@[0-9a-f]{40}[^\n]*\n((?: {8}[^\n]*\n)*)/.exec(job);
  if (!checkout) errors.push(`the ${JOB} job has no pinned actions/checkout step`);
  else if (!/^ {10}fetch-depth: 0$/m.test(checkout[1])) errors.push(`the ${JOB} checkout is not fetch-depth: 0 (full history)`);
  const code = job.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  if (/--(?:depth|shallow-since|shallow-exclude|deepen)\b|\bfetch-depth: (?!0\b)/.test(code)) {
    errors.push(`the ${JOB} job makes a depth-limited fetch, which makes the clone shallow again`);
  }
  if (!/\n {10}git fetch --no-tags origin "\$GRAPH_PROOF_BASE_SHA"\n/.test(job)) {
    errors.push(`the ${JOB} job no longer fetches the exact PR base with a full-depth fetch`);
  }
  return errors;
}

const live = () => ({
  report: preflightReport(),
  preflightSource: readFileSync(PREFLIGHT, 'utf8'),
  dockerfile: readFileSync(DOCKERFILE, 'utf8'),
  workflow: readFileSync(WORKFLOW, 'utf8'),
  setupFlutter: readFileSync(SETUP_FLUTTER, 'utf8'),
  fvmrc: readFileSync(FVMRC, 'utf8'),
  dartPinSource: readFileSync(DART_PIN_FILE, 'utf8'),
});

test('every tool the Local gates preflight demands is provided by the image or the Local gates job', () => {
  const ctx = live();
  const names = demandedTools(ctx.report).flatMap((t) => t.names);
  for (const t of ['java', 'luajit', 'trivy', 'git', 'docker', 'deno', 'semgrep']) assert.ok(names.includes(t), `derived list lacks ${t}`);
  assert.deepEqual(provenanceProblems(ctx), []);
});

test('the demanded trivy version is the gate [81] pin and the image installs exactly it', () => {
  const pin = /^export const TRIVY_VERSION = '([^']+)';$/m.exec(readFileSync('scripts/check-container-iac-scan.mjs', 'utf8'))[1];
  const ctx = live();
  assert.equal(demandedTools(ctx.report).find((t) => t.names.includes('trivy')).version, pin);
  assert.ok(ctx.dockerfile.includes(`releases/download/v${pin}/trivy_${pin}_Linux-`));
});

test('the Local gates job checks out full history and never fetches with a depth (review finding 3)', () => {
  const wf = readFileSync(WORKFLOW, 'utf8');
  assert.deepEqual(historyProblems(wf), []);
  const job = jobBlock(wf);
  const swap = (from, to) => {
    const mutated = wf.replace(job, job.replace(from, to));
    assert.notEqual(mutated, wf, `fixture did not apply ${to}`);
    return historyProblems(mutated).join('\n');
  };
  assert.match(swap('fetch-depth: 0\n', 'fetch-depth: 1\n'), /not fetch-depth: 0/);
  assert.match(swap('          fetch-depth: 0\n', ''), /not fetch-depth: 0/);
  assert.match(swap('git fetch --no-tags origin "$GRAPH_PROOF_BASE_SHA"', 'git fetch --no-tags --depth=1 origin "$GRAPH_PROOF_BASE_SHA"'), /depth-limited fetch/);
  assert.match(swap('git fetch --no-tags origin "$GRAPH_PROOF_BASE_SHA"', 'git fetch --no-tags origin "$GRAPH_PROOF_BASE_SHA" --deepen 1'), /depth-limited fetch/);
  assert.match(swap('          git fetch --no-tags origin "$GRAPH_PROOF_BASE_SHA"\n', ''), /no longer fetches the exact PR base/);
  // A comment that mentions --depth is not a fetch.
  assert.deepEqual(historyProblems(wf.replace(job, job.replace('# Never --depth here', '# Never --depth here (really)'))), []);
});

test('runner image downloads are checksummed per architecture, root-owned, cleaned and end as 1001:121', () => {
  assert.deepEqual(imageHygieneProblems(readFileSync(DOCKERFILE, 'utf8')), []);
});

test('a new preflight tool, a removed image tool or a moved pin is refused (hostile cases)', () => {
  const ctx = live();
  const planted = (patch) => provenanceProblems({ ...ctx, ...patch });
  // A tool added to the preflight that nobody provides.
  const extra = `${ctx.report}\n  - zstd not on PATH — [99] invented gate\n`;
  assert.match(planted({ report: extra }).join('\n'), /zstd: the preflight demands it/);
  // The image stops installing trivy / java / luajit.
  for (const tool of ['trivy', 'java', 'luajit']) {
    const dockerfile = ctx.dockerfile.replace(new RegExp(`(RUN for t in [^;]*?) ${tool}\\b`), '$1');
    assert.notEqual(dockerfile, ctx.dockerfile, `fixture did not remove ${tool}`);
    assert.ok(planted({ dockerfile }).some((e) => e.split(':')[0].split(' or ').includes(tool)), `removed ${tool} accepted`);
  }
  // The gate pin moves while the image stays.
  const bumped = ctx.report.replace(/^( {2}- trivy )[0-9.]+/m, (_, lead) => `${lead}0.78.0`);
  assert.match(planted({ report: bumped }).join('\n'), /trivy 0\.78\.0: the image build does not compare/);
  // The Deno pin moves while the workflow stays.
  const deno = ctx.report.replace(/^( {2}- deno )[0-9.]+/m, (_, lead) => `${lead}9.9.9`);
  assert.match(planted({ report: deno }).join('\n'), /deno 9\.9\.9: the local-gates-mirror job does not install/);
  // The Dart or Flutter pin moves while setup-flutter.sh stays (review finding 1:
  // these were accepted at any version).
  for (const [tool, v] of [['dart', '9.9.9'], ['flutter', '9.8.8']]) {
    const moved = ctx.report.replace(new RegExp(`^( {2}- ${tool} )[0-9.]+`, 'm'), (_, lead) => `${lead}${v}`);
    assert.notEqual(moved, ctx.report, `fixture did not move ${tool}`);
    assert.match(planted({ report: moved }).join('\n'), new RegExp(`${tool} ${v.replaceAll('.', '\\.')}: the local-gates-mirror job does not install`));
  }
  // The whole class: for EVERY job-installed tool with a compared version, a
  // moved demand is refused, so no version check can be a constant.
  const versioned = demandedTools(ctx.report).filter((t) => t.version && t.names.some((n) => JOB_PROVIDED[n]));
  assert.deepEqual(versioned.map((t) => t.names[0]).sort(), ['dart', 'deno', 'flutter']);
  for (const { names: [tool] } of versioned) {
    const moved = ctx.report.replace(new RegExp(`^( {2}- ${tool} )[0-9.]+`, 'm'), (_, lead) => `${lead}0.0.0`);
    assert.match(planted({ report: moved }).join('\n'), new RegExp(`^${tool} 0\\.0\\.0: the local-gates-mirror job does not install`, 'm'), `${tool} accepts any version`);
  }
  // setup-flutter.sh stops comparing the bundled Dart or the reported Flutter.
  for (const [cmp, tool] of [['[ "$DART_REPORTED" = "$DART_PIN" ] || die', 'dart'], ['[ "$REPORTED" = "$PIN" ] || die', 'flutter']]) {
    const setupFlutter = ctx.setupFlutter.replace(cmp, 'true || die');
    assert.notEqual(setupFlutter, ctx.setupFlutter);
    assert.match(planted({ setupFlutter }).join('\n'), new RegExp(`^${tool} [0-9.]+: .*no longer compares`, 'm'));
  }
  // The step passes another pin file to setup-flutter.sh.
  const argWorkflow = ctx.workflow.replace('run: bash scripts/ci/setup-flutter.sh\n', 'run: bash scripts/ci/setup-flutter.sh other.fvmrc\n');
  assert.notEqual(argWorkflow, ctx.workflow);
  assert.match(planted({ workflow: argWorkflow }).join('\n'), /flutter: the local-gates-mirror job no longer has the step/);
  // The openssl system-directory check disappears from the image.
  const noSsl = ctx.dockerfile.replace('PATH=/usr/bin:/bin:/usr/sbin:/sbin command -v openssl >/dev/null', 'true');
  assert.match(planted({ dockerfile: noSsl }).join('\n'), /openssl: the preflight requires it in a system directory/);
  // An empty derivation (for example a preflight that crashes) is not a pass.
  assert.match(planted({ report: '' }).join('\n'), /derivation is vacuous/);
});

test('image hygiene refuses an owner-keeping tar, an unchecked download and a root final USER', () => {
  const df = readFileSync(DOCKERFILE, 'utf8');
  assert.match(imageHygieneProblems(df.replace('tar --no-same-owner -xzf /tmp/trivy', 'tar -xzf /tmp/trivy')).join('\n'), /keeps the archive's owner/);
  assert.match(imageHygieneProblems(df.replace(/echo "\$\{tv_sha\} {2}\/tmp\/trivy\.tar\.gz" \| sha256sum -c - \\\n\s*&& /, '')).join('\n'), /without a SHA-256 check: \/tmp\/trivy/);
  assert.match(imageHygieneProblems(df.replace(/\n {8}amd64\) tv_arch=64bit; tv_sha=[0-9a-f]{64} ;; \\/, '')).join('\n'), /per-architecture checksums/);
  assert.match(imageHygieneProblems(df.replace(/USER 1001:121\s*$/, 'USER root\n')).join('\n'), /final USER/);
});

test('the preflight report parser reads alternatives and versions exactly', () => {
  const sample = [
    '  - git not on PATH — [6]',
    '  - lua or luajit not on PATH — [71] envoy',
    '  - deno 2.9.0 not on PATH — [12]',
    '  - trivy ? not on PATH — [81]',
    '  - node_modules/pg/package.json missing (root pg — [17]); run the repository installs',
  ].join('\n');
  assert.deepEqual(demandedTools(sample), [
    { names: ['git'], version: null },
    { names: ['lua', 'luajit'], version: null },
    { names: ['deno'], version: '2.9.0' },
    { names: ['trivy'], version: null },
  ]);
  const scratch = mkdtempSync(join(tmpdir(), 'bp-gate-tools-fixture-'));
  const fake = join(scratch, 'preflight.sh');
  writeFileSync(fake, "echo 'FAIL: preflight found 1 missing precondition(s); each one makes a later gate fail:'\necho '  - zstd not on PATH — [99]'\nexit 1\n");
  assert.deepEqual(demandedTools(preflightReport(fake)), [{ names: ['zstd'], version: null }]);
});
