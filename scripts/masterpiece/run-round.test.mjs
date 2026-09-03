/**
 * Mutation-sensitive tests for the source-bound masterpiece detection runner.
 * No real Codex process is launched: every child is a deterministic fake.
 *
 * Run: node --test --test-reporter=tap scripts/masterpiece/run-round.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  chmodSync, cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync,
  readdirSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const RUNNER = path.join(REPO_ROOT, 'scripts', 'masterpiece', 'run-round.sh');
const CONTROL_PLANE = path.join(REPO_ROOT, 'scripts', 'masterpiece', 'control_plane.py');
const REPO_ANGLES = path.join(REPO_ROOT, 'scripts', 'masterpiece', 'angles');

const FAKE_CODEX = `#!/usr/bin/env bash
set -u
out=""
prompt=""
while [ $# -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    exec|--sandbox|read-only) shift ;;
    *) prompt="$1"; shift ;;
  esac
done
task=$(basename "$out" | sed -E 's/^\\.?(c[0-9]+).*/\\1/')
printf '%s\\n' "$task" >> "$CODEX_CALLS"
printf '%s' "$prompt" > "$CODEX_PROMPTS/$task.prompt"
if [ -n "\${FAKE_CODEX_DELAY:-}" ]; then
  mkdir -p "$FAKE_CODEX_ACTIVE"
  : > "$FAKE_CODEX_ACTIVE/$task"
  find "$FAKE_CODEX_ACTIVE" -type f | wc -l | tr -d ' ' >> "$FAKE_CODEX_COUNTS"
  printf '\\n' >> "$FAKE_CODEX_COUNTS"
  sleep "$FAKE_CODEX_DELAY"
  rm -f "$FAKE_CODEX_ACTIVE/$task"
fi
case " \${FAKE_CODEX_MUTATE_ANGLES:-} " in
  *" $task "*) printf 'writer moved source\\n' > "$FIXTURE_ROOT/writer-move.txt" ;;
esac
case " \${FAKE_CODEX_FAIL_ANGLES:-} " in
  *" $task "*) printf 'simulated death\\n' >&2; exit 9 ;;
esac
case " \${FAKE_CODEX_QUOTA_ANGLES:-} " in
  *" $task "*) printf 'ERROR: provider usage limit reached; reset at 2099-01-01T00:00:00Z\\n' >&2; exit 1 ;;
esac
case " \${FAKE_CODEX_QUOTA_TEXT_ANGLES:-} " in
  *" $task "*) printf 'source text contains Quota exceeded; try again after the quoted example\\n' >&2 ;;
esac
case " \${FAKE_CODEX_QUOTA_FIELD_ANGLES:-} " in
  *" $task "*) printf '  error: "Too many requests. Please try again later."\\n' >&2 ;;
esac
case " \${FAKE_CODEX_TRUNCATE_ANGLES:-} " in
  *" $task "*) printf '{\"angle\":' > "$out"; exit 0 ;;
esac
case " \${FAKE_CODEX_WRONG_SHAPE_ANGLES:-} " in
  *" $task "*) printf '{\"findings\":[]}' > "$out"; exit 0 ;;
esac
case " \${FAKE_CODEX_WRONG_ANGLE_ANGLES:-} " in
  *" $task "*) result_angle=wrong ;;
  *) result_angle=$task ;;
esac
PROMPT_TEXT="$prompt" RESULT_ANGLE="$result_angle" OUTPUT_PATH="$out" python3 -B - <<'PY'
import json, os
examined=[]
for line in os.environ["PROMPT_TEXT"].splitlines():
    if line.startswith("ASSIGNED\\t"):
        examined.append(line.split("\\t",2)[1])
task=os.environ["RESULT_ANGLE"]
limit_hit=task in os.environ.get("FAKE_LIMIT_ANGLES", "").split()
reviewed=len(examined) - (1 if task in os.environ.get("FAKE_PARTIAL_ANGLES", "").split() else 0)
with open(os.environ["OUTPUT_PATH"],"w") as handle:
    json.dump({"angle":task,"examined":examined,"coverage":{"assigned_file_count":len(examined),"reviewed_file_count":reviewed,"limit_hit":limit_hit},"findings":[]},handle,separators=(",",":"))
PY
exit 0
`;

const STUB_LOOP = `import os, sys
from pathlib import Path
if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "brief":
    Path(os.environ["STUB_BRIEF_LOG"]).write_text(sys.argv[2])
    print(os.environ.get("STUB_COMMON", "COMMON BRIEF BODY"))
    raise SystemExit(0)
raise SystemExit(3)
`;

const MANDATORY_FIXTURE_FILES = {
  'supabase/migrations/001_fixture.sql': 'select 1;\n',
  '.github/workflows/ci.yml': 'name: fixture\n',
  'scripts/check-fixture.sh': '#!/bin/sh\nexit 0\n',
  'scripts/canonical-backend-verification.mjs': `
if (process.argv[2] !== 'check') process.exit(7);
if (process.env.FAKE_CANONICAL_FAIL === '1') {
  console.error('canonical receipt stale');
  process.exit(8);
}
console.log('CANONICAL_BACKEND_RECEIPT CURRENT head=fake tests=123/123');
`,
  'packages/shared/index.ts': 'export const fixture = true;\n',
  'apps/flutter/pubspec.yaml': 'name: fixture\n',
  'apps/flutter/pubspec.lock': 'packages: {}\n',
  'apps/flutter/android/build.gradle.kts': '// android fixture\n',
  'apps/flutter/ios/Runner/Info.plist': '<plist/>\n',
};

const MANDATORY_PATTERNS = [
  'supabase/migrations/**', '.github/workflows/**', 'scripts/**', 'packages/**',
  'apps/flutter/pubspec.yaml', 'apps/flutter/pubspec.lock',
  'apps/flutter/android/**', 'apps/flutter/ios/**',
];

const MANDATORY_SURFACES = [
  ['database_migrations', ['supabase/migrations/**']],
  ['ci_workflows', ['.github/workflows/**']],
  ['repository_scripts', ['scripts/**']],
  ['shared_contract_packages', ['packages/**']],
  ['native_release_config', [
    'apps/flutter/pubspec.yaml', 'apps/flutter/pubspec.lock',
    'apps/flutter/android/**', 'apps/flutter/ios/**',
  ]],
];

function matchesPattern(file, pattern) {
  if (pattern.endsWith('/**')) return file.startsWith(pattern.slice(0, -2));
  return file === pattern;
}

function command(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, `${command} ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.trim();
}

function writeState(root, { mode = 'repeat_sweep_plus_self_review', retired = [] } = {}) {
  writeFileSync(path.join(root, 'scripts', 'masterpiece', 'state.json'), JSON.stringify({
    round: 899,
    retired_angles: retired,
    next_round_plan: { round: 900, mode },
  }));
}

function makeFixture({ tasks = 4, mode = 'repeat_sweep_plus_self_review', retired = [] } = {}) {
  const outer = mkdtempSync(path.join(tmpdir(), 'mp-runner-'));
  const root = path.join(outer, 'repo');
  const masterpiece = path.join(root, 'scripts', 'masterpiece');
  const anglesDir = path.join(masterpiece, 'angles');
  mkdirSync(anglesDir, { recursive: true });
  mkdirSync(path.join(root, 'fixtures'), { recursive: true });
  mkdirSync(path.join(outer, 'bin'), { recursive: true });
  mkdirSync(path.join(outer, 'prompts'), { recursive: true });
  mkdirSync(path.join(outer, 'rounds'), { recursive: true });
  for (const [relative, contents] of Object.entries(MANDATORY_FIXTURE_FILES)) {
    const target = path.join(root, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, contents);
  }

  cpSync(RUNNER, path.join(masterpiece, 'run-round.sh'));
  chmodSync(path.join(masterpiece, 'run-round.sh'), 0o755);
  cpSync(CONTROL_PLANE, path.join(masterpiece, 'control_plane.py'));
  writeFileSync(path.join(masterpiece, 'loop.py'), STUB_LOOP);
  writeState(root, { mode, retired });

  const manifestTasks = [];
  for (let n = 1; n <= tasks; n += 1) {
    const id = `c${n}`;
    writeFileSync(path.join(anglesDir, `${id}.txt`), `ANGLE ${n}: hunt class ${n}.\n`);
    writeFileSync(path.join(root, 'fixtures', `${id}.txt`), `assigned source ${n}\n`);
    manifestTasks.push({
      id,
      kind: n === tasks ? 'self_review' : 'sweep',
      brief: `${id}.txt`,
      ...(n === tasks ? { pinned_ref: 'HEAD', assignment: 'pinned_diff' } : {}),
      include: n === 1
        ? [`fixtures/${id}.txt`, ...MANDATORY_PATTERNS]
        : [`fixtures/${id}.txt`],
    });
  }
  writeFileSync(path.join(anglesDir, 'manifest.json'), JSON.stringify({
    schema_version: 1,
    tasks: manifestTasks,
  }));
  writeFileSync(
    path.join(masterpiece, 'reachable_files.json'),
    `${JSON.stringify(Array.from(
      { length: tasks - 1 },
      (_, index) => `fixtures/c${index + 1}.txt`,
    ))}\n`,
  );

  const codex = path.join(outer, 'bin', 'codex');
  writeFileSync(codex, FAKE_CODEX);
  chmodSync(codex, 0o755);

  command('git', ['init', '-q'], root);
  command('git', ['add', '.'], root);
  command('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'base'], root);
  writeFileSync(path.join(root, 'fixtures', `c${tasks}.txt`), `assigned source ${tasks}\nself-review change\n`);
  command('git', ['add', '.'], root);
  command('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'fix wave'], root);
  const reviewRef = command('git', ['rev-parse', 'HEAD'], root);
  const manifestPath = path.join(anglesDir, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const selfReviewTasks = manifest.tasks.filter((task) => task.kind === 'self_review');
  assert.equal(selfReviewTasks.length, 1);
  selfReviewTasks[0].pinned_ref = reviewRef;
  writeFileSync(manifestPath, JSON.stringify(manifest));
  command('git', ['add', manifestPath], root);
  command('git', [
    '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-qm', 'pin self review',
  ], root);

  return {
    outer,
    root,
    tasks,
    runner: path.join(masterpiece, 'run-round.sh'),
    codex,
    calls: path.join(outer, 'calls.txt'),
    prompts: path.join(outer, 'prompts'),
    briefLog: path.join(outer, 'brief-arg.txt'),
    rounds: path.join(outer, 'rounds'),
    roundDir: path.join(outer, 'rounds', 'r900'),
    anglesDir,
  };
}

function enableAnchor(fixture) {
  writeState(fixture.root, { mode: 'fresh_sweep', retired: [] });
  command('git', ['add', 'scripts/masterpiece/state.json'], fixture.root);
  command('git', [
    '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-qm', 'prepare fresh bootstrap state',
  ], fixture.root);
  let bootstrap = createBoundedPlan(fixture, {
    outputName: 'anchor-bootstrap-plan.json',
  });
  const zero = run(fixture, {
    matrixManifest: bootstrap.plan,
    angleCount: String(bootstrap.declared.tasks.length),
  });
  assert.equal(zero.status, 0, zero.out);
  bootstrap = publishLedgerAndRefreshPartition(fixture, bootstrap);

  const prompt = 'FROZEN ROUND-INDEPENDENT QUESTION\nExact repeats reuse these bytes.\n';
  const pinnedRef = command('git', ['rev-parse', 'HEAD'], fixture.root);
  const mutableControlOutputs = new Set([
    'scripts/masterpiece/state.json',
    'scripts/masterpiece/state.json.bak',
    'scripts/masterpiece/audited_files.json',
  ]);
  const tracked = command('git', ['ls-files'], fixture.root).split('\n').filter(Boolean)
    .filter((file) => !mutableControlOutputs.has(file)).sort();
  const mandatorySurfaces = MANDATORY_SURFACES.map(([id, patterns]) => {
    const paths = tracked.filter((file) => patterns.some((pattern) => matchesPattern(file, pattern)));
    return { id, patterns, paths, count: paths.length, paths_sha256: sha256(canonical(paths)) };
  });
  const allMandatory = [...new Set(mandatorySurfaces.flatMap((surface) => surface.paths))].sort();
  const tasks = Array.from({ length: fixture.tasks }, (_, index) => {
    const number = index + 1;
    const id = `c${number}`;
    const briefPath = `scripts/masterpiece/angles/${id}.txt`;
    const assignedPaths = number === 1
      ? [...new Set([`fixtures/${id}.txt`, ...allMandatory])].sort()
      : [`fixtures/${id}.txt`];
    return {
      id,
      angle_id: id,
      shard: 1,
      angle_scope_sha256: sha256(canonical(assignedPaths)),
      kind: number === fixture.tasks ? 'self_review' : 'sweep',
      pinned_ref: number === fixture.tasks ? pinnedRef : null,
      brief_path: briefPath,
      brief_sha256: sha256(readFileSync(path.join(fixture.root, briefPath))),
      assigned_paths: assignedPaths,
    };
  });
  const matrixContract = {
    schema_version: 1,
    angle_manifest: {
      path: 'scripts/masterpiece/angles/manifest.json',
      sha256: sha256(readFileSync(path.join(fixture.root, 'scripts/masterpiece/angles/manifest.json'))),
    },
    angles: tasks.map((task) => ({
      id: task.angle_id,
      kind: task.kind,
      brief_path: task.brief_path,
      brief_sha256: task.brief_sha256,
      include: JSON.parse(readFileSync(path.join(fixture.root, 'scripts/masterpiece/angles/manifest.json'), 'utf8'))
        .tasks.find((declared) => declared.id === task.angle_id).include,
      assignment: task.kind === 'self_review' ? 'pinned_diff' : null,
      pinned_ref: task.pinned_ref,
      resolved_count: task.assigned_paths.length,
      resolved_paths_sha256: task.angle_scope_sha256,
      task_ids: [task.id],
    })),
    mandatory_surfaces: mandatorySurfaces,
  };
  const promptSha = sha256(prompt);
  const question = { frozen_prompt_sha256: promptSha, matrix_contract: matrixContract, tasks };
  const reachablePaths = tasks.filter((task) => task.kind === 'sweep').flatMap((task) => task.assigned_paths).sort();
  const anchorPath = path.join(fixture.outer, 'frozen-anchor.json');
  const evidenceRoot = `${anchorPath}.evidence`;
  mkdirSync(path.join(evidenceRoot, 'tasks'), { recursive: true });
  writeFileSync(path.join(evidenceRoot, '_common.txt'), prompt);
  const sourceManifest = tracked.map((file) => ({
    path: file,
    sha256: sha256(readFileSync(path.join(fixture.root, file))),
  }));
  const taskArtifacts = [];
  const dispatchTasks = tasks.map((task) => {
    const relative = `tasks/${task.id}.json`;
    const result = {
      angle: task.id,
      examined: task.assigned_paths,
      coverage: {
        assigned_file_count: task.assigned_paths.length,
        reviewed_file_count: task.assigned_paths.length,
        limit_hit: false,
      },
      findings: [],
    };
    writeFileSync(path.join(evidenceRoot, relative), `${JSON.stringify(result)}\n`);
    const artifactSha = sha256(readFileSync(path.join(evidenceRoot, relative)));
    taskArtifacts.push({ task_id: task.id, file: { path: relative, sha256: artifactSha } });
    return {
      ...Object.fromEntries(Object.entries(task).filter(([key]) => key !== 'assigned_paths')),
      assigned_files: task.assigned_paths.map((file) => ({
        path: file,
        sha256: sha256(readFileSync(path.join(fixture.root, file))),
      })),
      status: 'completed', artifact_valid: true,
      artifact_path: `${task.id}.json`, artifact_sha256: artifactSha,
    };
  });
  const frozenDispatch = {
    schema_version: 2, outcome: 'COMPLETE', complete: true, round: 900,
    mode: 'fresh_sweep', bounded_partition: true, matrix_contract: matrixContract,
    qualification: {
      eligible: false, preconditions_met: false, clean_source: true,
      anchor_eligible: true, anchor_preconditions_met: true, anchor_reasons: [],
      active_writers_declared: 0, recovery: false, reasons: [],
      exclusive_lock: {
        held: true, owner: 'detector:fixture', token: 'detector-token',
        path: path.join(fixture.rounds, '.run-round.lock'),
      },
    },
    incomplete_tasks: [],
    source: {
      pre_tree_fingerprint: '3'.repeat(64),
      post_tree_fingerprint: '3'.repeat(64),
      moved: false,
      manifest: sourceManifest,
    },
    tasks: dispatchTasks,
  };
  writeFileSync(path.join(evidenceRoot, '_dispatch.json'), `${JSON.stringify(frozenDispatch)}\n`);
  const anchor = {
    schema_version: 3,
    anchor_id: null,
    question_fingerprint: sha256(canonical(question)),
    frozen_prompt: { sha256: promptSha, text: prompt },
    tasks,
    matrix_contract: matrixContract,
    reachable: { paths: reachablePaths, count: reachablePaths.length, paths_sha256: sha256(canonical(reachablePaths)), inventory_sha256: '2'.repeat(64) },
    verification: {
      central: [
        { id: 'docker-info', argv: ['docker', 'info'] },
        { id: 'canonical-backend-run', argv: ['node', 'scripts/canonical-backend-verification.mjs', 'run'] },
        { id: 'canonical-backend-check', argv: ['node', 'scripts/canonical-backend-verification.mjs', 'check'] },
        { id: 'ci-local-gates', argv: ['env', 'CI=1', 'SEMGREP_REQUIRED=1', 'bash', 'scripts/ci-local-gates.sh'] },
      ],
      power: [{ name: 'runner', mutations: [
        {
          id: 'deleted',
          argv: [process.execPath, '-e', "const fs=require('fs');process.exit(fs.readFileSync('fixtures/c1.txt','utf8').includes('MUTANT')?1:0)"],
          target: 'fixtures/c1.txt',
          target_sha256: sha256(readFileSync(path.join(fixture.root, 'fixtures', 'c1.txt'))),
          old: 'assigned source 1',
          new: 'MUTANT deleted guard',
        },
        {
          id: 'neutered',
          argv: [process.execPath, '-e', "const fs=require('fs');process.exit(fs.readFileSync('fixtures/c1.txt','utf8').includes('MUTANT')?1:0)"],
          target: 'fixtures/c1.txt',
          target_sha256: sha256(readFileSync(path.join(fixture.root, 'fixtures', 'c1.txt'))),
          old: 'assigned source 1',
          new: 'MUTANT neutered guard',
        },
      ] }],
      artifacts: [
        { path: '.git/brightpath-verification/backend.json' },
        { path: '.git/brightpath-verification/backend.log' },
      ],
    },
    origin: {
      source_fingerprint: '3'.repeat(64),
      audit_input_fingerprint: auditInputFingerprint(fixture.root),
      evidence_root: evidenceRoot,
      dispatch: { path: '_dispatch.json', sha256: sha256(readFileSync(path.join(evidenceRoot, '_dispatch.json'))) },
      common_prompt: { path: '_common.txt', sha256: promptSha },
      task_artifacts: taskArtifacts,
      task_artifacts_sha256: sha256(canonical(taskArtifacts)),
    },
  };
  anchor.anchor_id = sha256(canonical(Object.fromEntries(Object.entries(anchor).filter(([key]) => key !== 'anchor_id'))));
  writeFileSync(anchorPath, `${JSON.stringify(anchor)}\n`);
  writeFileSync(path.join(fixture.root, 'scripts', 'masterpiece', 'state.json'), JSON.stringify({
    round: 900,
    retired_angles: [],
    masterpiece_control: {
      active_anchor: {
        path: anchorPath,
        sha256: sha256(readFileSync(anchorPath)),
        anchor_id: anchor.anchor_id,
        question_fingerprint: anchor.question_fingerprint,
      },
      qualified_repeats: [],
    },
    next_round_plan: {
      round: 900,
      mode: 'repeat_sweep',
      anchor_path: anchorPath,
      anchor_id: anchor.anchor_id,
      question_fingerprint: anchor.question_fingerprint,
      status: 'READY',
    },
  }));
  command('git', ['add', '.'], fixture.root);
  command('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'freeze anchor'], fixture.root);
  resetCalls(fixture);
  return { anchor, path: anchorPath, prompt };
}

function run(fixture, options = {}) {
  const result = spawnSync('bash', [fixture.runner], {
    cwd: options.cwd || fixture.root,
    encoding: 'utf8',
    env: {
      ...process.env,
      MASTERPIECE_ROOT: options.root || fixture.root,
      MASTERPIECE_ROUNDS_DIR: fixture.rounds,
      MASTERPIECE_CODEX: fixture.codex,
      MASTERPIECE_ANGLE_COUNT: options.angleCount ?? String(fixture.tasks),
      MASTERPIECE_MATRIX_MANIFEST: options.matrixManifest ?? '',
      MASTERPIECE_LAUNCH_STAGGER: '0',
      MASTERPIECE_MAX_PARALLEL: options.maxParallel ?? '4',
      MASTERPIECE_COVERAGE_LOG: path.join(fixture.outer, 'absent-coverage.log'),
      MASTERPIECE_ACTIVE_WRITERS: options.activeWriters ?? '0',
      MASTERPIECE_RECOVERY: options.recovery ? '1' : '0',
      CODEX_CALLS: fixture.calls,
      CODEX_PROMPTS: fixture.prompts,
      FIXTURE_ROOT: fixture.root,
      STUB_BRIEF_LOG: fixture.briefLog,
      STUB_COMMON: options.common ?? 'COMMON BRIEF BODY',
      FAKE_CODEX_FAIL_ANGLES: options.fail ?? '',
      FAKE_CODEX_QUOTA_ANGLES: options.quota ?? '',
      FAKE_CODEX_QUOTA_TEXT_ANGLES: options.quotaText ?? '',
      FAKE_CODEX_QUOTA_FIELD_ANGLES: options.quotaField ?? '',
      MASTERPIECE_QUOTA_RESET_AT: options.quotaResetAt ?? '',
      FAKE_CODEX_TRUNCATE_ANGLES: options.truncate ?? '',
      FAKE_CODEX_WRONG_SHAPE_ANGLES: options.wrongShape ?? '',
      FAKE_CODEX_WRONG_ANGLE_ANGLES: options.wrongAngle ?? '',
      FAKE_CODEX_MUTATE_ANGLES: options.mutate ?? '',
      FAKE_CODEX_DELAY: options.delay ?? '',
      FAKE_CODEX_ACTIVE: path.join(fixture.outer, 'active-codex'),
      FAKE_CODEX_COUNTS: path.join(fixture.outer, 'concurrency-counts.txt'),
      FAKE_CANONICAL_FAIL: options.canonicalFail ? '1' : '0',
      FAKE_LIMIT_ANGLES: options.limit ?? '',
      FAKE_PARTIAL_ANGLES: options.partial ?? '',
    },
  });
  return { status: result.status, out: `${result.stdout || ''}${result.stderr || ''}` };
}

function calls(fixture) {
  if (!existsSync(fixture.calls)) return [];
  return readFileSync(fixture.calls, 'utf8').split('\n').filter(Boolean).sort();
}

function resetCalls(fixture) { writeFileSync(fixture.calls, ''); }
function dispatch(fixture) { return JSON.parse(readFileSync(path.join(fixture.roundDir, '_dispatch.json'), 'utf8')); }
function sha256(data) { return createHash('sha256').update(data).digest('hex'); }
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function auditInputFingerprint(root) {
  const listed = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'buffer' });
  assert.equal(listed.status, 0, listed.stderr?.toString() || 'git ls-files failed');
  const mutableControlOutputs = new Set([
    'scripts/masterpiece/state.json',
    'scripts/masterpiece/state.json.bak',
    'scripts/masterpiece/audited_files.json',
  ]);
  const files = listed.stdout.toString().split('\0').filter(Boolean)
    .filter((file) => !mutableControlOutputs.has(file)).sort()
    .map((file) => ({ path: file, sha256: sha256(readFileSync(path.join(root, file))) }));
  return sha256(canonical({ files }));
}

function createBoundedPlan(
  fixture,
  { bulkFiles = 0, ignoredDerived = false, outputName = 'bounded-plan.json' } = {},
) {
  const initialManifest = JSON.parse(
    readFileSync(path.join(fixture.anglesDir, 'manifest.json'), 'utf8'),
  );
  const initialSelfReviews = initialManifest.tasks.filter(
    (task) => task.kind === 'self_review',
  );
  assert.equal(initialSelfReviews.length, 1);
  let selfReviewRef = initialSelfReviews[0].pinned_ref;
  const reachablePaths = Array.from(
    { length: fixture.tasks - 1 },
    (_, index) => `fixtures/c${index + 1}.txt`,
  );
  if (bulkFiles > 0 || ignoredDerived) {
    const manifestPath = path.join(fixture.anglesDir, 'manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const selfReviewTasks = manifest.tasks.filter((task) => task.kind === 'self_review');
    assert.equal(selfReviewTasks.length, 1, 'fixture must declare exactly one self-review task');
    assert.equal(
      selfReviewTasks[0].pinned_ref,
      selfReviewRef,
      'fixture caller ref must remain identical to the tracked manifest pin',
    );
    if (bulkFiles > 0) manifest.tasks[0].include.push('bulk/**');
    if (ignoredDerived) manifest.tasks[0].include.push('derived/**');
    writeFileSync(manifestPath, JSON.stringify(manifest));
    for (let index = 0; index < bulkFiles; index += 1) {
      const relative = `bulk/file-${String(index).padStart(2, '0')}.txt`;
      const target = path.join(fixture.root, relative);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, `bulk source ${index}\n`);
      reachablePaths.push(relative);
    }
    if (ignoredDerived) {
      writeFileSync(path.join(fixture.root, '.gitignore'), 'derived/**\n');
      const relative = 'derived/compiled.g.dart';
      const target = path.join(fixture.root, relative);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, 'ignored derived runtime source\n');
      reachablePaths.push(relative);
    }
    writeFileSync(
      path.join(fixture.root, 'scripts', 'masterpiece', 'reachable_files.json'),
      `${JSON.stringify(reachablePaths)}\n`,
    );
    command('git', ['add', '.'], fixture.root);
    command('git', [
      '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
      'commit', '-qm', 'expand bounded fixture',
    ], fixture.root);
  }
  const reachable = path.join(
    fixture.root, 'scripts', 'masterpiece', 'reachable_files.json',
  );
  const prompt = path.join(fixture.outer, 'bootstrap-prompt.txt');
  const plan = path.join(fixture.outer, outputName);
  writeFileSync(prompt, 'FROZEN BOOTSTRAP QUESTION\n');
  command('python3', [
    path.join(fixture.root, 'scripts', 'masterpiece', 'control_plane.py'),
    'create-partition', '--root', fixture.root, '--reachable', reachable,
    '--angles-manifest', 'scripts/masterpiece/angles/manifest.json',
    '--self-review-ref', selfReviewRef, '--prompt', prompt, '--output', plan,
  ], fixture.root);
  return {
    plan, prompt, reachable, declared: JSON.parse(readFileSync(plan, 'utf8')),
  };
}

function publishLedgerAndRefreshPartition(fixture, bounded) {
  const bootstrapDir = path.join(fixture.outer, 'bootstrap-origin');
  cpSync(fixture.roundDir, bootstrapDir, { recursive: true });
  const bootstrapPlan = path.join(fixture.outer, 'bootstrap-plan.json');
  cpSync(bounded.plan, bootstrapPlan);
  const bootstrapDispatchPath = path.join(bootstrapDir, '_dispatch.json');
  const bootstrapDispatch = JSON.parse(readFileSync(bootstrapDispatchPath, 'utf8'));
  bootstrapDispatch.round_dir = realpathSync(bootstrapDir);
  bootstrapDispatch.manifest = {
    path: realpathSync(bootstrapPlan),
    sha256: sha256(readFileSync(bootstrapPlan)),
  };
  writeFileSync(bootstrapDispatchPath, `${JSON.stringify(bootstrapDispatch)}\n`);
  const ledgerPath = path.join(
    fixture.root, 'scripts', 'masterpiece', 'audited_files.json',
  );
  command('python3', [
    path.join(fixture.root, 'scripts', 'masterpiece', 'control_plane.py'),
    'bootstrap-ledger', '--root', fixture.root,
    '--dispatch', bootstrapDispatchPath, '--round-dir', bootstrapDir,
    '--reachable', bounded.reachable, '--output', ledgerPath,
  ], fixture.root);
  command('git', ['add', 'scripts/masterpiece/audited_files.json'], fixture.root);
  command('git', [
    '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-qm', 'publish immutable audit ledger',
  ], fixture.root);

  const refreshed = createBoundedPlan(fixture, {
    outputName: 'post-bootstrap-bounded-plan.json',
  });
  const rerun = run(fixture, {
    matrixManifest: refreshed.plan,
    angleCount: String(refreshed.declared.tasks.length),
  });
  assert.equal(rerun.status, 0, rerun.out);
  return refreshed;
}

function createVerificationPlan(fixture) {
  const target = path.join(fixture.root, 'fixtures', 'c1.txt');
  const verification = path.join(fixture.outer, 'verification-plan.json');
  const detectsMutant = [
    process.execPath, '-e',
    "const fs=require('fs');process.exit(fs.readFileSync('fixtures/c1.txt','utf8').includes('MUTANT')?1:0)",
  ];
  writeFileSync(verification, `${JSON.stringify({
    central: [
      { id: 'docker-info', argv: ['docker', 'info'] },
      { id: 'canonical-backend-run', argv: ['node', 'scripts/canonical-backend-verification.mjs', 'run'] },
      { id: 'canonical-backend-check', argv: ['node', 'scripts/canonical-backend-verification.mjs', 'check'] },
      { id: 'ci-local-gates', argv: ['env', 'CI=1', 'SEMGREP_REQUIRED=1', 'bash', 'scripts/ci-local-gates.sh'] },
    ],
    power: [{ name: 'runner', mutations: [
      {
        id: 'deleted', argv: detectsMutant, target: 'fixtures/c1.txt',
        target_sha256: sha256(readFileSync(target)), old: 'assigned source 1',
        new: 'MUTANT deleted guard',
      },
      {
        id: 'neutered', argv: detectsMutant, target: 'fixtures/c1.txt',
        target_sha256: sha256(readFileSync(target)), old: 'assigned source 1',
        new: 'MUTANT neutered guard',
      },
    ] }],
    artifacts: [
      { path: '.git/brightpath-verification/backend.json' },
      { path: '.git/brightpath-verification/backend.log' },
    ],
  })}\n`);
  return verification;
}

function freezeRunnerDispatch(fixture, { reachable, prompt }, output) {
  return spawnSync('python3', [
    path.join(fixture.root, 'scripts', 'masterpiece', 'control_plane.py'),
    'freeze-anchor', '--root', fixture.root,
    '--dispatch', path.join(fixture.roundDir, '_dispatch.json'),
    '--reachable', reachable, '--prompt', prompt,
    '--verification-plan', createVerificationPlan(fixture), '--output', output,
  ], { cwd: fixture.root, encoding: 'utf8' });
}

test('repository carries an authoritative ten-task manifest and every brief', () => {
  const manifest = JSON.parse(readFileSync(path.join(REPO_ANGLES, 'manifest.json'), 'utf8'));
  assert.equal(manifest.schema_version, 1);
  assert.deepEqual(manifest.tasks.map((task) => task.id), Array.from({ length: 10 }, (_, n) => `c${n + 1}`));
  for (const task of manifest.tasks) {
    assert.ok(readFileSync(path.join(REPO_ANGLES, task.brief), 'utf8').length > 100);
    assert.ok(task.include.length > 0);
  }
  const selfReview = manifest.tasks.find((task) => task.kind === 'self_review');
  assert.equal(selfReview.id, 'c10');
  assert.match(selfReview.pinned_ref, /^[0-9a-f]{9}$/);
  assert.deepEqual(readdirSync(REPO_ANGLES).filter((name) => /^c\d+\.txt$/.test(name)).sort(),
    ['c1.txt', 'c10.txt', 'c2.txt', 'c3.txt', 'c4.txt', 'c5.txt', 'c6.txt', 'c7.txt', 'c8.txt', 'c9.txt']);
});

test('partition creation rejects a caller self-review ref that differs from the tracked manifest', () => {
  const fixture = makeFixture();
  const requestedRef = command('git', ['rev-parse', 'HEAD'], fixture.root);
  writeFileSync(path.join(fixture.root, 'fixtures', 'c1.txt'), 'later source change\n');
  command('git', ['add', '.'], fixture.root);
  command('git', [
    '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-qm', 'move manifest HEAD without moving requested ref',
  ], fixture.root);

  const reachable = path.join(
    fixture.root, 'scripts', 'masterpiece', 'reachable_files.json',
  );
  const prompt = path.join(fixture.outer, 'mismatch-prompt.txt');
  const plan = path.join(fixture.outer, 'mismatch-plan.json');
  writeFileSync(prompt, 'FROZEN MISMATCH QUESTION\n');
  const result = spawnSync('python3', [
    path.join(fixture.root, 'scripts', 'masterpiece', 'control_plane.py'),
    'create-partition', '--root', fixture.root, '--reachable', reachable,
    '--angles-manifest', 'scripts/masterpiece/angles/manifest.json',
    '--self-review-ref', requestedRef, '--prompt', prompt, '--output', plan,
  ], { cwd: fixture.root, encoding: 'utf8' });

  assert.equal(result.status, 2, `${result.stdout || ''}${result.stderr || ''}`);
  assert.match(
    `${result.stdout || ''}${result.stderr || ''}`,
    /requested self-review ref differs from the tracked angles manifest/,
  );
  assert.equal(existsSync(plan), false);
});

test('the shared brief derives its backend count from a current canonical receipt', () => {
  const fixture = makeFixture();
  writeFileSync(path.join(fixture.outer, 'absent-coverage.log'), 'Tests: 999\n');

  const result = run(fixture);

  assert.equal(result.status, 0, result.out);
  assert.match(readFileSync(fixture.briefLog, 'utf8'), /^Tests: 123 \(canonical receipt current\)/);
});

test('a stale canonical receipt aborts before any detector is launched', () => {
  const fixture = makeFixture();

  const result = run(fixture, { canonicalFail: true });

  assert.equal(result.status, 2, result.out);
  assert.match(result.out, /canonical backend receipt is not current/);
  assert.deepEqual(calls(fixture), []);
});

test('the live runner rejects limit-hit and partial-review detector receipts', () => {
  const source = readFileSync(RUNNER, 'utf8');
  assert.match(source, /coverage\["limit_hit"\]\s+is\s+not\s+False/);
  assert.match(source, /coverage\["reviewed_file_count"\]\s*!=\s*len\(assigned\)/);
});

test('limit-hit and partial-review outputs are nonterminal', () => {
  for (const options of [{ limit: 'c2' }, { partial: 'c2' }]) {
    const fixture = makeFixture();
    const result = run(fixture, options);
    assert.equal(result.status, 1, result.out);
    assert.ok(dispatch(fixture).incomplete_tasks.includes('c2'));
  }
});

test('qualifying complete run emits the frozen v2 dispatch contract', () => {
  const fixture = makeFixture();
  const result = run(fixture);
  assert.equal(result.status, 0, result.out);
  const record = dispatch(fixture);
  assert.equal(record.schema_version, 2);
  assert.equal(record.outcome, 'COMPLETE');
  assert.equal(record.raw_mode, 'repeat_sweep_plus_self_review');
  assert.equal(record.mode, 'repeat_sweep');
  assert.equal(record.round, 900);
  assert.equal(record.round_dir, realpathSync(fixture.roundDir));
  assert.deepEqual(record.expected_tasks, ['c1', 'c2', 'c3', 'c4']);
  assert.deepEqual(record.completed_tasks, record.expected_tasks);
  assert.deepEqual(record.incomplete_tasks, []);
  assert.equal(record.qualification.eligible, true);
  assert.equal(record.qualification.preconditions_met, true);
  assert.equal(record.qualification.clean_source, true);
  assert.equal(record.qualification.active_writers_declared, 0);
  assert.equal(record.qualification.exclusive_lock.held, true);
  assert.ok(record.qualification.exclusive_lock.owner);
  assert.ok(record.qualification.exclusive_lock.token);
  assert.equal(record.source.moved, false);
  assert.equal(record.source.pre_tree_fingerprint, record.source.post_tree_fingerprint);
  assert.match(record.source.pre_tree_fingerprint, /^[0-9a-f]{64}$/);
  assert.equal(record.tasks.at(-1).kind, 'self_review');
  assert.match(record.tasks.at(-1).pinned_ref, /^[0-9a-f]{40}$/);
  for (const task of record.tasks) {
    assert.equal(task.status, 'completed');
    assert.equal(task.exit_code, 0);
    assert.equal(task.artifact_valid, true);
    assert.equal(task.artifact_error, null);
    assert.equal(readFileSync(path.join(fixture.roundDir, task.status_file), 'utf8'), 'exit 0\n');
    assert.equal(task.artifact_sha256, sha256(readFileSync(path.join(fixture.roundDir, task.artifact_path))));
  }
});

test('activated anchor supplies the exact round-independent prompt and bounded matrix', () => {
  const fixture = makeFixture();
  const frozen = enableAnchor(fixture);
  const result = run(fixture);
  assert.equal(result.status, 0, result.out);
  const record = dispatch(fixture);
  assert.equal(record.anchor_id, frozen.anchor.anchor_id);
  assert.equal(record.question_fingerprint, frozen.anchor.question_fingerprint);
  assert.equal(readFileSync(path.join(fixture.roundDir, '_common.txt'), 'utf8'), frozen.prompt);
  assert.equal(record.tasks.length, fixture.tasks);
  for (const task of record.tasks) {
    assert.ok(task.assigned_files.length >= 1 && task.assigned_files.length <= 40);
    const frozenTask = frozen.anchor.tasks.find((item) => item.id === task.id);
    assert.deepEqual(task.assigned_files.map((item) => item.path), frozenTask.assigned_paths);
  }
  assert.equal(existsSync(fixture.briefLog), false, 'frozen repeats must not re-render loop/state prose');
});

test('pre-anchor partition plan runs exact <=40-file chunks but cannot qualify', () => {
  const fixture = makeFixture();
  const { plan, reachable, declared } = createBoundedPlan(fixture);
  const result = run(fixture, {
    matrixManifest: plan,
    angleCount: String(declared.tasks.length),
  });
  assert.equal(result.status, 0, result.out);
  assert.doesNotMatch(result.out, /anchor keys differ|ERROR:/,
    'probing a bounded partition as a possible anchor must not emit a false error');
  const record = dispatch(fixture);
  assert.equal(record.bounded_partition, true);
  assert.equal(record.qualification.eligible, false);
  assert.equal(record.qualification.preconditions_met, false);
  assert.equal(record.qualification.anchor_eligible, false);
  assert.equal(record.qualification.anchor_preconditions_met, false);
  assert.match(record.qualification.reasons.join(' '), /establishes an anchor/);
  assert.match(record.qualification.anchor_reasons.join(' '), /mode repeat_sweep/);
  const swept = new Set(record.tasks.filter((task) => task.kind === 'sweep')
    .flatMap((task) => task.assigned_files.map((item) => item.path)));
  for (const reachablePath of JSON.parse(readFileSync(reachable, 'utf8'))) {
    assert.ok(swept.has(reachablePath), `reachable path omitted: ${reachablePath}`);
  }
  for (const mandatoryPath of Object.keys(MANDATORY_FIXTURE_FILES)) {
    assert.ok(swept.has(mandatoryPath), `mandatory path omitted: ${mandatoryPath}`);
  }
  assert.ok(record.tasks.every((task) => task.assigned_files.length <= 40));
});

test('runner-generated fresh bounded zero is anchor-ready but repeat-ineligible and freezes', () => {
  const fixture = makeFixture({ mode: 'fresh_sweep' });
  let bounded = createBoundedPlan(fixture);
  const result = run(fixture, {
    matrixManifest: bounded.plan,
    angleCount: String(bounded.declared.tasks.length),
  });
  assert.equal(result.status, 0, result.out);
  const record = dispatch(fixture);
  assert.equal(record.qualification.eligible, false);
  assert.equal(record.qualification.preconditions_met, false);
  assert.equal(record.qualification.anchor_eligible, true);
  assert.equal(record.qualification.anchor_preconditions_met, true);
  assert.deepEqual(record.qualification.anchor_reasons, []);

  bounded = publishLedgerAndRefreshPartition(fixture, bounded);
  const anchor = path.join(fixture.outer, 'runner-frozen-anchor.json');
  const frozen = freezeRunnerDispatch(fixture, bounded, anchor);
  assert.equal(frozen.status, 0, `${frozen.stdout || ''}${frozen.stderr || ''}`);
  command('python3', [
    path.join(fixture.root, 'scripts', 'masterpiece', 'control_plane.py'),
    'validate-anchor', anchor,
  ], fixture.root);
});

test('fresh anchor readiness fails closed for forged fields, active writers, and retirement', () => {
  {
    const fixture = makeFixture({ mode: 'fresh_sweep' });
    let bounded = createBoundedPlan(fixture);
    assert.equal(run(fixture, {
      matrixManifest: bounded.plan,
      angleCount: String(bounded.declared.tasks.length),
    }).status, 0);
    bounded = publishLedgerAndRefreshPartition(fixture, bounded);
    const dispatchPath = path.join(fixture.roundDir, '_dispatch.json');
    const forged = dispatch(fixture);
    forged.qualification.anchor_preconditions_met = false;
    writeFileSync(dispatchPath, `${JSON.stringify(forged)}\n`);
    const rejected = freezeRunnerDispatch(
      fixture, bounded, path.join(fixture.outer, 'forged-anchor.json'),
    );
    assert.equal(rejected.status, 2, rejected.stdout);
    assert.match(`${rejected.stdout || ''}${rejected.stderr || ''}`, /stale or forged/);
  }

  for (const scenario of [
    { name: 'active writers', run: { activeWriters: '1' }, reason: /zero active writers/ },
    { name: 'retirement', run: {}, retired: ['c1'], reason: /forbids retired angles/ },
  ]) {
    const fixture = makeFixture({ mode: 'fresh_sweep' });
    let bounded = createBoundedPlan(fixture);
    assert.equal(run(fixture, {
      matrixManifest: bounded.plan,
      angleCount: String(bounded.declared.tasks.length),
    }).status, 0);
    bounded = publishLedgerAndRefreshPartition(fixture, bounded);
    if (scenario.retired) {
      writeState(fixture.root, { mode: 'fresh_sweep', retired: scenario.retired });
      command('git', ['add', 'scripts/masterpiece/state.json'], fixture.root);
      command('git', [
        '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
        'commit', '-qm', 'publish retirement state',
      ], fixture.root);
      bounded = createBoundedPlan(fixture, {
        outputName: 'retired-bounded-plan.json',
      });
    }
    const result = run(fixture, {
      ...scenario.run,
      matrixManifest: bounded.plan,
      angleCount: String(bounded.declared.tasks.length),
    });
    assert.equal(result.status, 0, `${scenario.name}: ${result.out}`);
    const readiness = dispatch(fixture).qualification;
    assert.equal(readiness.eligible, false);
    assert.equal(readiness.anchor_eligible, true);
    assert.equal(readiness.anchor_preconditions_met, false);
    assert.match(readiness.anchor_reasons.join(' '), scenario.reason);
    const rejected = freezeRunnerDispatch(
      fixture, bounded, path.join(fixture.outer, `${scenario.name.replaceAll(' ', '-')}-anchor.json`),
    );
    assert.equal(rejected.status, 2, `${rejected.stdout || ''}${rejected.stderr || ''}`);
    assert.match(`${rejected.stdout || ''}${rejected.stderr || ''}`, /anchor-ready/);
  }
});

test('runner source-binds an explicitly reachable ignored generated input', () => {
  const fixture = makeFixture();
  const { plan, declared } = createBoundedPlan(fixture, { ignoredDerived: true });
  const result = run(fixture, {
    matrixManifest: plan,
    angleCount: String(declared.tasks.length),
  });
  assert.equal(result.status, 0, result.out);
  const record = dispatch(fixture);
  const derived = record.source.manifest.find(
    (item) => item.path === 'derived/compiled.g.dart',
  );
  assert.ok(derived, 'ignored reachable input was absent from the source manifest');
  assert.equal(
    derived.sha256,
    sha256(readFileSync(path.join(fixture.root, derived.path))),
  );
  resetCalls(fixture);
  rmSync(path.join(fixture.root, derived.path));
  const missing = run(fixture, {
    matrixManifest: plan,
    angleCount: String(declared.tasks.length),
  });
  assert.equal(missing.status, 2, missing.out);
  assert.deepEqual(calls(fixture), []);
});

test('runner rejects mutated angle, brief, mandatory surface, and >40-file matrices before dispatch', () => {
  const cases = [
    {
      name: 'dropped angle',
      mutate(plan) { plan.matrix_contract.angles.splice(1, 1); },
    },
    {
      name: 'changed brief',
      mutate(plan) {
        plan.matrix_contract.angles[0].brief_sha256 = '0'.repeat(64);
        for (const task of plan.tasks.filter((item) => item.angle_id === 'c1')) {
          task.brief_sha256 = '0'.repeat(64);
        }
      },
    },
    {
      name: 'omitted mandatory surface',
      mutate(plan) {
        const surface = plan.matrix_contract.mandatory_surfaces[0];
        surface.paths.pop();
        surface.count = surface.paths.length;
        surface.paths_sha256 = sha256(canonical(surface.paths));
      },
    },
    {
      name: 'over 40 files',
      bulkFiles: 41,
      mutate(plan) {
        const shards = plan.tasks.filter((item) => item.angle_id === 'c1');
        assert.ok(shards.length >= 2, 'bulk fixture must create a second c1 shard');
        shards[0].assigned_paths.push(shards[1].assigned_paths[0]);
      },
    },
  ];
  for (const mutation of cases) {
    const fixture = makeFixture();
    const { plan, declared } = createBoundedPlan(fixture, {
      bulkFiles: mutation.bulkFiles || 0,
    });
    mutation.mutate(declared);
    declared.matrix_id = sha256(canonical(
      Object.fromEntries(Object.entries(declared).filter(([key]) => key !== 'matrix_id')),
    ));
    writeFileSync(plan, `${JSON.stringify(declared)}\n`);
    const result = run(fixture, {
      matrixManifest: plan,
      angleCount: String(declared.tasks.length),
    });
    assert.equal(result.status, 2, `${mutation.name}: ${result.out}`);
    assert.deepEqual(calls(fixture), [], `${mutation.name} dispatched an agent`);
  }
});

test('anchor or state identity mutation aborts before dispatch', () => {
  const fixture = makeFixture();
  const frozen = enableAnchor(fixture);
  const changed = JSON.parse(readFileSync(frozen.path, 'utf8'));
  changed.frozen_prompt.text = 'silently changed question\n';
  writeFileSync(frozen.path, JSON.stringify(changed));
  const invalidAnchor = run(fixture);
  assert.equal(invalidAnchor.status, 2, invalidAnchor.out);
  assert.match(invalidAnchor.out, /anchor failed validation/);
  assert.deepEqual(calls(fixture), []);

  writeFileSync(frozen.path, `${JSON.stringify(frozen.anchor)}\n`);
  const statePath = path.join(fixture.root, 'scripts', 'masterpiece', 'state.json');
  const state = JSON.parse(readFileSync(statePath, 'utf8'));
  state.next_round_plan.question_fingerprint = '0'.repeat(64);
  writeFileSync(statePath, JSON.stringify(state));
  const invalidState = run(fixture, { recovery: true });
  assert.equal(invalidState.status, 2, invalidState.out);
  assert.match(invalidState.out, /canonical state is not committed and exact/);
  assert.deepEqual(calls(fixture), []);
});

test('dirty state cannot strip an activated anchor and bypass control preflight', () => {
  const fixture = makeFixture();
  enableAnchor(fixture);
  const statePath = path.join(fixture.root, 'scripts', 'masterpiece', 'state.json');
  const state = JSON.parse(readFileSync(statePath, 'utf8'));
  state.next_round_plan = { round: 900, mode: 'repeat_sweep', status: 'READY' };
  writeFileSync(statePath, JSON.stringify(state));
  const result = run(fixture, { recovery: true });
  assert.equal(result.status, 2, result.out);
  assert.match(result.out, /canonical state is not committed and exact/);
  assert.deepEqual(calls(fixture), []);
});

test('anchor repeat preflight rejects a changed canonical ledger before fan-out', () => {
  const fixture = makeFixture();
  enableAnchor(fixture);
  const ledger = path.join(
    fixture.root, 'scripts', 'masterpiece', 'audited_files.json',
  );
  writeFileSync(ledger, `${readFileSync(ledger, 'utf8')} `);
  const result = run(fixture, { recovery: true });
  assert.equal(result.status, 2, result.out);
  assert.match(result.out, /control inputs are not committed, current, and complete/);
  assert.deepEqual(calls(fixture), []);
});

test('dirty downgrade of two-repeat COMPLETE state cannot launch an accidental third sweep', () => {
  const fixture = makeFixture();
  enableAnchor(fixture);
  const statePath = path.join(fixture.root, 'scripts', 'masterpiece', 'state.json');
  const state = JSON.parse(readFileSync(statePath, 'utf8'));
  state.next_round_plan.status = 'COMPLETE';
  writeFileSync(statePath, JSON.stringify(state));
  command('git', ['add', 'scripts/masterpiece/state.json'], fixture.root);
  command('git', [
    '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-qm', 'publish complete state',
  ], fixture.root);
  const complete = run(fixture, { recovery: true });
  assert.equal(complete.status, 2, complete.out);
  assert.match(complete.out, /already has two qualified repeat sweeps/);
  assert.deepEqual(calls(fixture), []);

  state.next_round_plan = { round: 902, mode: 'repeat_sweep', status: 'READY' };
  writeFileSync(statePath, JSON.stringify(state));
  const result = run(fixture, { recovery: true });
  assert.equal(result.status, 2, result.out);
  assert.match(result.out, /canonical state is not committed and exact/);
  assert.deepEqual(calls(fixture), []);
});

test('source and matrix fingerprints use the frozen canonical algorithms', () => {
  const fixture = makeFixture();
  assert.equal(run(fixture).status, 0);
  const record = dispatch(fixture);
  const sourcePayload = { head: record.source.head, files: [...record.source.manifest].sort((a, b) => a.path.localeCompare(b.path)) };
  assert.equal(record.source.pre_tree_fingerprint, sha256(canonical(sourcePayload)));
  const tasks = record.tasks.map((task) => ({
    id: task.id,
    angle_id: task.angle_id,
    shard: task.shard,
    angle_scope_sha256: task.angle_scope_sha256,
    kind: task.kind,
    pinned_ref: task.pinned_ref,
    brief_path: task.brief_path,
    brief_sha256: task.brief_sha256,
    prompt_sha256: task.prompt_sha256,
    assigned_files: [...task.assigned_files].sort((a, b) => a.path.localeCompare(b.path)),
  })).sort((a, b) => a.id.localeCompare(b.id));
  assert.equal(record.matrix_fingerprint, sha256(canonical({
    mode: 'repeat_sweep', matrix_contract: record.matrix_contract, tasks,
  })));
});

test('all task and union assignments are runner-generated exact digest inventories', () => {
  const fixture = makeFixture();
  assert.equal(run(fixture).status, 0);
  const record = dispatch(fixture);
  for (const task of record.tasks) {
    assert.ok(task.assigned_files.length > 0);
    const artifact = JSON.parse(readFileSync(path.join(fixture.roundDir, task.artifact_path)));
    assert.equal(artifact.angle, task.id);
    assert.deepEqual(new Set(artifact.examined), new Set(task.assigned_files.map((item) => item.path)));
    for (const item of task.assigned_files) {
      assert.equal(item.sha256, sha256(readFileSync(path.join(fixture.root, item.path))));
      const union = record.assigned_files.find((candidate) => candidate.path === item.path);
      assert.equal(union.sha256, item.sha256);
      assert.ok(union.tasks.includes(task.id));
    }
  }
});

test('missing brief aborts before any fake agent dispatch', () => {
  const fixture = makeFixture();
  rmSync(path.join(fixture.anglesDir, 'c3.txt'));
  const result = run(fixture);
  assert.equal(result.status, 2);
  assert.match(result.out, /angle brief missing or empty: c3/);
  assert.deepEqual(calls(fixture), []);
});

test('unknown mode aborts instead of silently becoming non-qualifying', () => {
  const fixture = makeFixture();
  writeState(fixture.root, { mode: 'looks_like_repeat' });
  command('git', ['add', 'scripts/masterpiece/state.json'], fixture.root);
  command('git', [
    '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-qm', 'publish malformed round plan',
  ], fixture.root);
  const result = run(fixture);
  assert.equal(result.status, 2);
  assert.match(result.out, /unsupported round mode/);
  assert.deepEqual(calls(fixture), []);
});

test('repeat_sweep_plus_self_review is rendered as countable repeat_sweep', () => {
  const fixture = makeFixture();
  assert.equal(run(fixture).status, 0);
  assert.equal(dispatch(fixture).mode, 'repeat_sweep');
  assert.equal(dispatch(fixture).qualification.eligible, true);
});

test('retirement cannot shrink a qualification matrix', () => {
  const fixture = makeFixture({ retired: ['c2'] });
  const result = run(fixture);
  assert.equal(result.status, 2);
  assert.match(result.out, /forbids retirement/);
  assert.deepEqual(calls(fixture), []);
});

test('recovery ignores retirement, runs the complete matrix, and remains ineligible', () => {
  const fixture = makeFixture({ retired: ['c2'] });
  const result = run(fixture, { recovery: true });
  assert.equal(result.status, 0, result.out);
  assert.deepEqual(calls(fixture), ['c1', 'c2', 'c3', 'c4']);
  const record = dispatch(fixture);
  assert.equal(record.qualification.eligible, false);
  assert.equal(record.qualification.recovery, true);
  assert.match(record.qualification.reasons.join(' '), /retired angles were ignored/);
});

test('dirty audited source cannot start a qualifying run', () => {
  const fixture = makeFixture();
  writeFileSync(path.join(fixture.root, 'dirty.txt'), 'untracked\n');
  const result = run(fixture);
  assert.equal(result.status, 2);
  assert.match(result.out, /requires a clean audited source tree/);
  assert.deepEqual(calls(fixture), []);
});

test('mutable audit-ledger writes do not dirty a qualifying source binding', () => {
  const fixture = makeFixture();
  writeState(fixture.root);
  writeFileSync(path.join(fixture.root, 'scripts', 'masterpiece', 'state.json.bak'), '{"round":900}\n');
  writeFileSync(path.join(fixture.root, 'scripts', 'masterpiece', 'audited_files.json'), '{"audited":{}}\n');
  const result = run(fixture);
  assert.equal(result.status, 0, result.out);
  const record = dispatch(fixture);
  assert.equal(record.qualification.eligible, true);
  assert.equal(record.qualification.clean_source, true);
  assert.equal(record.source.manifest.some((item) => item.path.endsWith('state.json')), false);
  assert.equal(record.source.manifest.some((item) => item.path.endsWith('audited_files.json')), false);
});

test('qualification requires explicit zero active-writer attestation', () => {
  const fixture = makeFixture();
  const result = run(fixture, { activeWriters: '-1' });
  assert.equal(result.status, 2);
  assert.match(result.out, /requires MASTERPIECE_ACTIVE_WRITERS=0/);
  assert.deepEqual(calls(fixture), []);
});

test('MASTERPIECE_ROOT must be the exact repository root', () => {
  const fixture = makeFixture();
  const result = run(fixture, { root: path.join(fixture.root, 'scripts') });
  assert.equal(result.status, 2);
  assert.match(result.out, /must be the repository root/);
  assert.deepEqual(calls(fixture), []);
});

test('source movement during fan-out forces explicit INDETERMINATE', () => {
  const fixture = makeFixture();
  const result = run(fixture, { mutate: 'c2' });
  assert.equal(result.status, 1, result.out);
  const record = dispatch(fixture);
  assert.equal(record.outcome, 'INDETERMINATE');
  assert.equal(record.complete, false);
  assert.equal(record.source.moved, true);
  assert.match(record.qualification.reasons.join(' '), /source tree moved/);
});

test('truncated strict JSON is not terminal and only that task relaunches', () => {
  const fixture = makeFixture();
  const first = run(fixture, { truncate: 'c2' });
  assert.equal(first.status, 1, first.out);
  assert.deepEqual(dispatch(fixture).incomplete_tasks, ['c2']);
  assert.equal(JSON.parse(readFileSync(path.join(fixture.roundDir, 'c2.receipt.json'))).exit_code, 0,
    'receipt records actual child exit separately from artifact validation');
  resetCalls(fixture);
  const second = run(fixture);
  assert.equal(second.status, 0, second.out);
  assert.deepEqual(calls(fixture), ['c2']);
});

test('wrong result shape and wrong angle id are rejected', () => {
  for (const options of [{ wrongShape: 'c1' }, { wrongAngle: 'c1' }]) {
    const fixture = makeFixture();
    const result = run(fixture, options);
    assert.equal(result.status, 1, result.out);
    assert.deepEqual(dispatch(fixture).incomplete_tasks, ['c1']);
    assert.equal(dispatch(fixture).tasks.find((task) => task.id === 'c1').artifact_valid, false);
  }
});

test('nonzero/killed child records actual exit and is never resumable', () => {
  const fixture = makeFixture();
  const first = run(fixture, { fail: 'c3' });
  assert.equal(first.status, 1, first.out);
  const failed = JSON.parse(readFileSync(path.join(fixture.roundDir, 'c3.receipt.json')));
  assert.equal(failed.exit_code, 9);
  assert.equal(readFileSync(path.join(fixture.roundDir, 'c3.status'), 'utf8'), 'exit 9\n');
  resetCalls(fixture);
  assert.equal(run(fixture).status, 0);
  assert.deepEqual(calls(fixture), ['c3']);
});

test('quota exhaustion blocks fan-out, preserves attempts, and resumes after reset', () => {
  const fixture = makeFixture();
  const first = run(fixture, {
    maxParallel: '1',
    quota: 'c2',
    quotaResetAt: '4102444800',
  });
  assert.equal(first.status, 1, first.out);
  assert.deepEqual(calls(fixture), ['c1', 'c2']);
  assert.equal(dispatch(fixture).phase, 'quota_blocked');
  assert.deepEqual(dispatch(fixture).quota_block.blocked_tasks, ['c2']);
  assert.deepEqual(dispatch(fixture).incomplete_tasks, ['c2', 'c3', 'c4']);

  resetCalls(fixture);
  const paused = run(fixture);
  assert.equal(paused.status, 1, paused.out);
  assert.match(paused.out, /dispatch paused/);
  assert.deepEqual(calls(fixture), []);

  const resumed = run(fixture, { quotaResetAt: '0' });
  assert.equal(resumed.status, 0, resumed.out);
  assert.deepEqual(calls(fixture), ['c2', 'c3', 'c4']);
  assert.equal(dispatch(fixture).outcome, 'COMPLETE');
  const attempts = readdirSync(path.join(fixture.roundDir, '_attempts', 'c2'));
  assert.ok(attempts.length > 0, 'failed attempt was not archived before retry');
  assert.ok(
    existsSync(path.join(fixture.roundDir, '_attempts', 'c2', attempts[0], 'c2.receipt.json')),
    'the quota receipt was not preserved before retry',
  );
});

test('quoted quota language in a valid detector log does not block the matrix', () => {
  const fixture = makeFixture();
  const result = run(fixture, { quotaText: 'c1' });
  assert.equal(result.status, 0, result.out);
  assert.equal(dispatch(fixture).outcome, 'COMPLETE');
  assert.equal(dispatch(fixture).quota_block, null);
});

test('detector evidence fields that resemble quota errors do not block the matrix', () => {
  const fixture = makeFixture();
  const result = run(fixture, { quotaField: 'c1' });
  assert.equal(result.status, 0, result.out);
  assert.equal(dispatch(fixture).outcome, 'COMPLETE');
  assert.equal(dispatch(fixture).quota_block, null);
});

test('stale output plus running status does not trigger the killed-output resume trap', () => {
  const fixture = makeFixture();
  mkdirSync(fixture.roundDir, { recursive: true });
  writeFileSync(path.join(fixture.roundDir, 'c2.json'), JSON.stringify({ angle: 'c2', examined: ['fixtures/c2.txt'], findings: [] }));
  writeFileSync(path.join(fixture.roundDir, 'c2.status'), 'running 2026-08-22T00:00:00Z\n');
  const result = run(fixture);
  assert.equal(result.status, 0, result.out);
  assert.ok(calls(fixture).includes('c2'));
});

test('changed tracked brief invalidates every source-bound terminal receipt', () => {
  const fixture = makeFixture();
  assert.equal(run(fixture).status, 0);
  resetCalls(fixture);
  writeFileSync(path.join(fixture.anglesDir, 'c2.txt'), 'ANGLE 2 CHANGED: a different audit question.\n');
  const second = run(fixture, { recovery: true });
  assert.equal(second.status, 0, second.out);
  assert.deepEqual(calls(fixture), ['c1', 'c2', 'c3', 'c4'],
    'exact source binding invalidates all artifacts when any source input changes');
  assert.equal(dispatch(fixture).qualification.eligible, false);
});

test('changed rendered common brief invalidates prompt-bound terminal receipts', () => {
  const fixture = makeFixture();
  assert.equal(run(fixture, { common: 'FIRST COMMON' }).status, 0);
  resetCalls(fixture);
  const second = run(fixture, { common: 'SECOND COMMON' });
  assert.equal(second.status, 0, second.out);
  assert.deepEqual(calls(fixture), ['c1', 'c2', 'c3', 'c4']);
});

test('successful unchanged rerun launches nothing and marks every task resumed', () => {
  const fixture = makeFixture();
  assert.equal(run(fixture).status, 0);
  resetCalls(fixture);
  const second = run(fixture);
  assert.equal(second.status, 0, second.out);
  assert.deepEqual(calls(fixture), []);
  assert.ok(dispatch(fixture).tasks.every((task) => task.resumed));
});

test('exclusive runner lock fails closed before dispatch', () => {
  const fixture = makeFixture();
  const lock = path.join(fixture.rounds, '.run-round.lock');
  mkdirSync(lock);
  writeFileSync(path.join(lock, 'owner'), 'other:1\ntoken\n');
  const result = run(fixture);
  assert.equal(result.status, 2);
  assert.match(result.out, /another runner owns/);
  assert.deepEqual(calls(fixture), []);
});

test('detector fan-out enforces its declared concurrency ceiling', () => {
  const fixture = makeFixture({ tasks: 8 });
  const result = run(fixture, {
    maxParallel: '2',
    delay: '0.15',
  });
  assert.equal(result.status, 0, result.out);
  const counts = readFileSync(
    path.join(fixture.outer, 'concurrency-counts.txt'),
    'utf8',
  ).split('\n').filter(Boolean).map(Number);
  assert.equal(counts.length, 8);
  assert.ok(
    counts.every((count) => count >= 1 && count <= 2),
    `observed active detector counts: ${counts.join(',')}`,
  );
  assert.ok(counts.includes(2), 'the proof never observed a full two-child batch');
});

test('invalid detector concurrency limits fail before dispatch', () => {
  for (const maxParallel of ['0', '17', 'unbounded']) {
    const fixture = makeFixture();
    const result = run(fixture, { maxParallel });
    assert.equal(result.status, 2, maxParallel + ': ' + result.out);
    assert.match(result.out, /MASTERPIECE_MAX_PARALLEL/);
    assert.deepEqual(calls(fixture), []);
  }
});
