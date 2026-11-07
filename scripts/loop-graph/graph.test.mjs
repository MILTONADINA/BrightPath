import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { runGraph, topologicalOrder } from './graph.mjs';
import {
  createRoundNodes,
  GATE_COMMANDS,
  validateDetectArtifact,
} from './nodes.mjs';
import {
  acquireRunLock,
  convergenceVerdict,
  hasMatchingConvergence,
  reportConvergence,
  resetMismatchedConvergence,
} from './run.mjs';
import {
  createEmptyState,
  ensureRound,
  finalizeRoundState,
  readState,
} from './state.mjs';

function completed(exitCode = 0, extra = {}) {
  return {
    completion: Promise.resolve({ exitCode, signal: null, error: null, ...extra }),
    killGroup() {},
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

test('topologicalOrder puts every dependency before its dependent', () => {
  const nodes = [
    { id: 'e', deps: ['c', 'd'] },
    { id: 'c', deps: ['a', 'b'] },
    { id: 'd', deps: ['a'] },
    { id: 'b', deps: [] },
    { id: 'a', deps: [] },
  ];
  const order = topologicalOrder(nodes);
  const position = new Map(order.map((id, index) => [id, index]));

  assert.deepEqual(new Set(order), new Set(nodes.map((node) => node.id)));
  for (const node of nodes) {
    for (const dependencyId of node.deps) {
      assert.ok(
        position.get(dependencyId) < position.get(node.id),
        `${dependencyId} should precede ${node.id}`,
      );
    }
  }
});

test('cycle detection fails before executing anything', async () => {
  const calls = [];
  const nodes = [
    { id: 'a', deps: ['c'] },
    { id: 'b', deps: ['a'] },
    { id: 'c', deps: ['b'] },
  ];

  await assert.rejects(
    runGraph({
      nodes,
      executor(node) {
        calls.push(node.id);
        return completed();
      },
    }),
    /dependency cycle.*a, b, c/i,
  );
  assert.deepEqual(calls, []);
});

test('parallel execution never exceeds the concurrency cap', async () => {
  let active = 0;
  let maxActive = 0;
  const nodes = Array.from({ length: 7 }, (_, index) => ({
    id: `node-${index}`,
    deps: [],
  }));

  const states = await runGraph({
    nodes,
    concurrency: 2,
    executor() {
      active += 1;
      maxActive = Math.max(maxActive, active);
      const completion = new Promise((resolve) => {
        setTimeout(() => {
          active -= 1;
          resolve({ exitCode: 0, signal: null, error: null });
        }, 10);
      });
      return { completion, killGroup() {} };
    },
  });

  assert.equal(maxActive, 2);
  assert.ok(Object.values(states).every((state) => state.status === 'SUCCEEDED'));
});

test('dependency failure causes descendants to be SKIPPED, never executed', async () => {
  const calls = [];
  const nodes = [
    { id: 'detect', deps: [] },
    { id: 'verify', deps: ['detect'] },
    { id: 'fix', deps: ['verify'] },
    { id: 'independent', deps: [] },
  ];

  const states = await runGraph({
    nodes,
    concurrency: 3,
    executor(node) {
      calls.push(node.id);
      return completed(node.id === 'detect' ? 23 : 0);
    },
  });

  assert.equal(states.detect.status, 'FAILED');
  assert.equal(states.detect.exitCode, 23);
  assert.equal(states.verify.status, 'SKIPPED');
  assert.equal(states.fix.status, 'SKIPPED');
  assert.equal(states.independent.status, 'SUCCEEDED');
  assert.deepEqual(new Set(calls), new Set(['detect', 'independent']));
});

test(
  'timeout kills the execution handle and marks the node FAILED without wedging',
  { timeout: 1_000 },
  async () => {
    const killed = [];
    const hanging = deferred();
    const nodes = [
      { id: 'hang', deps: [], timeoutMs: 20 },
      { id: 'after', deps: ['hang'] },
    ];

    const states = await runGraph({
      nodes,
      timeoutKillGraceMs: 100,
      executor(node) {
        if (node.id === 'after') throw new Error('dependent must not execute');
        return {
          completion: hanging.promise,
          killGroup(reason) {
            killed.push(reason);
            hanging.resolve({ exitCode: null, signal: 'SIGKILL', error: null });
          },
        };
      },
    });

    assert.deepEqual(killed, ['timeout']);
    assert.equal(states.hang.status, 'FAILED');
    assert.equal(states.hang.timedOut, true);
    assert.equal(states.hang.exitCode, null);
    assert.equal(states.after.status, 'SKIPPED');
  },
);

test(
  'timeout covers an executor that never returns an execution handle',
  { timeout: 1_000 },
  async () => {
    const states = await runGraph({
      nodes: [{ id: 'stuck-factory', deps: [], timeoutMs: 15 }],
      timeoutKillGraceMs: 20,
      executor: () => new Promise(() => {}),
    });

    assert.equal(states['stuck-factory'].status, 'FAILED');
    assert.equal(states['stuck-factory'].timedOut, true);
    assert.match(states['stuck-factory'].error, /kill grace expired/i);
  },
);

test('an invalid executor handle fails the node instead of crashing the graph', async () => {
  const calls = [];
  const states = await runGraph({
    nodes: [
      { id: 'invalid', deps: [] },
      { id: 'dependent', deps: ['invalid'] },
    ],
    executor(node) {
      calls.push(node.id);
      return undefined;
    },
  });

  assert.deepEqual(calls, ['invalid']);
  assert.equal(states.invalid.status, 'FAILED');
  assert.match(states.invalid.error, /execution handle/i);
  assert.equal(states.dependent.status, 'SKIPPED');
});

test(
  'a delayed invalid handle after timeout is bounded and recorded as FAILED',
  { timeout: 1_000 },
  async () => {
    const states = await runGraph({
      nodes: [{ id: 'late-invalid', deps: [], timeoutMs: 5 }],
      timeoutKillGraceMs: 100,
      executor: () => new Promise((resolve) => setTimeout(() => resolve(undefined), 20)),
    });

    assert.equal(states['late-invalid'].status, 'FAILED');
    assert.equal(states['late-invalid'].timedOut, true);
    assert.equal(states['late-invalid'].cleanupIncomplete, true);
    assert.match(states['late-invalid'].error, /invalid execution handle/i);
  },
);

test(
  'a late timed-out handle persists its process group for safe resume cleanup',
  { timeout: 1_000 },
  async () => {
    const states = await runGraph({
      nodes: [
        {
          id: 'late-writer',
          deps: [],
          timeoutMs: 5,
          exclusiveGroup: 'working-tree-writer',
        },
      ],
      timeoutKillGraceMs: 50,
      executor: () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                processGroupId: 987654,
                hostBootMarker: 'test-boot',
                completion: new Promise(() => {}),
                killGroup: () => new Promise(() => {}),
              }),
            15,
          );
        }),
    });

    assert.equal(states['late-writer'].status, 'FAILED');
    assert.equal(states['late-writer'].cleanupIncomplete, true);
    assert.equal(states['late-writer'].processGroupId, 987654);
    assert.equal(states['late-writer'].hostBootMarker, 'test-boot');
  },
);

test(
  'a hanging kill hook or completion cannot outlive the bounded kill grace',
  { timeout: 1_000 },
  async () => {
    let killCalled = 0;
    const states = await runGraph({
      nodes: [{ id: 'stuck-cleanup', deps: [], timeoutMs: 15 }],
      timeoutKillGraceMs: 20,
      executor() {
        return {
          completion: new Promise(() => {}),
          killGroup() {
            killCalled += 1;
            return new Promise(() => {});
          },
        };
      },
    });

    assert.equal(killCalled, 1);
    assert.equal(states['stuck-cleanup'].status, 'FAILED');
    assert.equal(states['stuck-cleanup'].timedOut, true);
    assert.match(states['stuck-cleanup'].error, /kill grace expired/i);
  },
);

test(
  'incomplete cleanup blocks later writers in the same exclusive group',
  { timeout: 1_000 },
  async () => {
    const calls = [];
    const nodes = [
      {
        id: 'fix:a',
        deps: [],
        timeoutMs: 15,
        exclusiveGroup: 'working-tree-writer',
      },
      {
        id: 'fix:b',
        deps: [],
        exclusiveGroup: 'working-tree-writer',
      },
    ];
    const states = await runGraph({
      nodes,
      concurrency: 2,
      timeoutKillGraceMs: 20,
      executor(node) {
        calls.push(node.id);
        if (node.id === 'fix:b') throw new Error('unsafe second writer was started');
        return {
          processGroupId: 4321,
          hostBootMarker: 'test-boot',
          completion: new Promise(() => {}),
          killGroup: () => new Promise(() => {}),
        };
      },
    });

    assert.deepEqual(calls, ['fix:a']);
    assert.equal(states['fix:a'].status, 'FAILED');
    assert.equal(states['fix:a'].cleanupIncomplete, true);
    assert.equal(states['fix:a'].processGroupId, 4321);
    assert.equal(states['fix:a'].hostBootMarker, 'test-boot');
    assert.equal(states['fix:b'].status, 'SKIPPED');
    assert.match(states['fix:b'].skipReason, /incomplete process cleanup/i);
  },
);

test('resume preserves and skips nodes already SUCCEEDED', async () => {
  const calls = [];
  const prior = {
    status: 'SUCCEEDED',
    startedAt: '2026-07-26T10:00:00.000Z',
    endedAt: '2026-07-26T10:01:00.000Z',
    exitCode: 0,
    signal: null,
    timedOut: false,
    error: null,
    attempts: [{ attempt: 1, exitCode: 0 }],
    logPath: '.loop-graph/round-1/a.log',
  };
  const nodes = [
    { id: 'a', deps: [] },
    { id: 'b', deps: ['a'] },
  ];

  const states = await runGraph({
    nodes,
    initialNodeStates: {
      a: prior,
      b: { status: 'RUNNING', attempts: [] },
    },
    executor(node) {
      calls.push(node.id);
      return completed();
    },
  });

  assert.deepEqual(calls, ['b']);
  assert.deepEqual(states.a, prior);
  assert.equal(states.b.status, 'SUCCEEDED');
});

test('per-node retry uses the real final exit and then releases dependents', async () => {
  const attempts = new Map();
  const calls = [];
  const nodes = [
    { id: 'flaky', deps: [], retries: 1 },
    { id: 'after', deps: ['flaky'] },
  ];

  const states = await runGraph({
    nodes,
    executor(node) {
      calls.push(node.id);
      const count = (attempts.get(node.id) ?? 0) + 1;
      attempts.set(node.id, count);
      return completed(node.id === 'flaky' && count === 1 ? 37 : 0);
    },
  });

  assert.equal(attempts.get('flaky'), 2);
  assert.equal(states.flaky.status, 'SUCCEEDED');
  assert.equal(states.flaky.exitCode, 0);
  assert.equal(states.flaky.attempts[0].exitCode, 37);
  assert.equal(states.flaky.attempts[1].exitCode, 0);
  assert.deepEqual(calls, ['flaky', 'flaky', 'after']);
});

test('resume continues durable attempt numbering instead of reusing attempt 1', async () => {
  const seenAttempts = [];
  const states = await runGraph({
    nodes: [{ id: 'retry-me', deps: [] }],
    initialNodeStates: {
      'retry-me': {
        status: 'FAILED',
        attempts: [{ attempt: 1, exitCode: 7 }],
      },
    },
    executor(_node, { attempt }) {
      seenAttempts.push(attempt);
      return completed();
    },
  });

  assert.deepEqual(seenAttempts, [2]);
  assert.deepEqual(
    states['retry-me'].attempts.map((attempt) => attempt.attempt),
    [1, 2],
  );
});

test('exclusive group serializes fix writers while other ready work may run', async () => {
  let activeWriters = 0;
  let maxActiveWriters = 0;
  let activeTotal = 0;
  let maxActiveTotal = 0;
  const nodes = [
    { id: 'fix:a', deps: [], exclusiveGroup: 'working-tree-writer' },
    { id: 'fix:b', deps: [], exclusiveGroup: 'working-tree-writer' },
    { id: 'reader', deps: [] },
  ];

  const states = await runGraph({
    nodes,
    concurrency: 3,
    executor(node) {
      const writer = node.id.startsWith('fix:');
      activeTotal += 1;
      maxActiveTotal = Math.max(maxActiveTotal, activeTotal);
      if (writer) {
        activeWriters += 1;
        maxActiveWriters = Math.max(maxActiveWriters, activeWriters);
      }
      return {
        completion: new Promise((resolve) => {
          setTimeout(() => {
            activeTotal -= 1;
            if (writer) activeWriters -= 1;
            resolve({ exitCode: 0, signal: null, error: null });
          }, 15);
        }),
        killGroup() {},
      };
    },
  });

  assert.equal(maxActiveWriters, 1);
  assert.equal(maxActiveTotal, 2);
  assert.ok(Object.values(states).every((state) => state.status === 'SUCCEEDED'));
});

test('an indeterminate round resets rather than increments the zero counter', async () => {
  const nodes = [
    { id: 'fix', kind: 'codex', deps: [] },
    { id: 'gate:local', kind: 'gate', deps: ['fix'] },
    { id: 'report', kind: 'report', deps: ['gate:local'] },
  ];
  const nodeStates = await runGraph({
    nodes,
    executor(node) {
      return completed(node.id === 'gate:local' ? 9 : 0);
    },
  });
  const state = {
    version: 1,
    currentRound: 1,
    consecutiveZeroRounds: 1,
    rounds: {},
  };
  const round = {
    number: 2,
    counterBeforeRound: 1,
    nodes: {},
  };

  const result = finalizeRoundState({
    state,
    round,
    nodes,
    nodeStates,
    confirmedCount: 0,
  });

  assert.equal(nodeStates['gate:local'].status, 'FAILED');
  assert.equal(nodeStates.report.status, 'SKIPPED');
  assert.equal(result.outcome, 'INDETERMINATE');
  assert.equal(result.counterAfterRound, 0);
  assert.equal(state.consecutiveZeroRounds, 0);
});

test('an empty durable state file is treated as a fresh state', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'brightpath-loop-state-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const statePath = path.join(directory, 'state.json');
  await writeFile(statePath, '', 'utf8');

  const state = await readState(statePath);

  assert.equal(state.currentRound, null);
  assert.equal(state.consecutiveZeroRounds, 0);
  assert.deepEqual(state.rounds, {});
});

test('gate descriptors preserve the five canonical commands verbatim', () => {
  assert.deepEqual(GATE_COMMANDS, {
    backend: 'node scripts/canonical-backend-verification.mjs run',
    portal: 'npm --prefix apps/portal test',
    local: 'bash scripts/ci-local-gates.sh',
    deno: 'bash scripts/test-edge-functions.sh supabase/functions/',
    flutter: 'cd apps/flutter && dart run build_runner build && FLUTTER_SUPPRESS_ANALYTICS=true flutter test',
  });
});

test('backend gate writes a round-local verification receipt', async (t) => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), 'brightpath-loop-receipt-'));
  t.after(() => rm(repoRoot, { recursive: true, force: true }));
  const nodes = createRoundNodes({ repoRoot, roundNumber: 4, scopes: ['backend'] });
  const backendGate = nodes.find((node) => node.id === 'gate:backend');
  const receiptCheck = nodes.find(
    (node) => node.id === 'gate:backend-receipt-current',
  );
  const report = nodes.find((node) => node.id === 'report');

  assert.equal(
    backendGate.receiptPath,
    path.join(repoRoot, '.loop-graph', 'round-4', 'gate-backend.receipt.json'),
  );
  const invocation = await backendGate.invocation();
  assert.equal(invocation.command, process.execPath);
  assert.deepEqual(invocation.args, [
    path.join(repoRoot, 'scripts', 'canonical-backend-verification.mjs'),
    'run',
    '--receipt',
    backendGate.receiptPath,
  ]);
  assert.deepEqual(
    receiptCheck.deps,
    ['gate:backend', 'gate:portal', 'gate:local', 'gate:deno', 'gate:flutter'],
  );
  assert.deepEqual(report.deps, ['gate:backend-receipt-current']);
  const checkInvocation = await receiptCheck.invocation();
  assert.deepEqual(checkInvocation.args, [
    path.join(repoRoot, 'scripts', 'canonical-backend-verification.mjs'),
    'check',
    '--receipt',
    backendGate.receiptPath,
  ]);
});

test('round nodes use the requested per-scope dependency and no-op clean fixers', async (t) => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), 'brightpath-loop-nodes-'));
  t.after(() => rm(repoRoot, { recursive: true, force: true }));
  const roundDir = path.join(repoRoot, '.loop-graph', 'round-1');
  await mkdir(roundDir, { recursive: true });
  const nodes = createRoundNodes({ repoRoot, roundNumber: 1, scopes: ['backend'] });
  const detector = nodes.find((node) => node.id === 'detect:backend');
  await writeFile(
    path.join(roundDir, 'detect-backend.json'),
    `${JSON.stringify({
      scope: 'backend',
      coverage: {
        ...detector.sourceManifest,
        reviewed_file_count: detector.sourceManifest.file_count,
        limit_hit: false,
      },
      findings: [],
    })}\n`,
    'utf8',
  );
  await writeFile(
    path.join(roundDir, 'verify-backend.json'),
    `${JSON.stringify({ scope: 'backend', verdicts: [] })}\n`,
    'utf8',
  );
  const fixer = nodes.find((node) => node.id === 'fix:backend');

  assert.deepEqual(fixer.deps, ['verify:backend']);
  assert.equal(fixer.exclusiveGroup, 'working-tree-writer');
  const invocation = await fixer.invocation({ attempt: 1, states: {} });
  assert.match(invocation.noopReason, /workspace-write process not spawned/);
  assert.equal(invocation.command, undefined);
});

test('detector coverage rejects partial and limit-hit artifacts', async (t) => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), 'brightpath-loop-coverage-'));
  t.after(() => rm(repoRoot, { recursive: true, force: true }));
  const sourcePath = path.join(repoRoot, 'backend', 'src');
  await mkdir(sourcePath, { recursive: true });
  await writeFile(path.join(sourcePath, 'one.ts'), 'export const one = 1;\n', 'utf8');

  // Synthetic roots are intentionally not git repositories, so inject the
  // operational contract directly into the validator proof.
  const sourceManifest = { file_count: 2, path_set_sha256: 'a'.repeat(64) };
  const artifact = {
    scope: 'backend',
    coverage: {
      ...sourceManifest,
      reviewed_file_count: 2,
      limit_hit: false,
    },
    findings: [],
  };

  assert.equal(validateDetectArtifact(artifact, 'backend', sourceManifest), artifact);
  assert.throws(
    () =>
      validateDetectArtifact(
        {
          ...artifact,
          coverage: { ...artifact.coverage, reviewed_file_count: 1 },
        },
        'backend',
        sourceManifest,
      ),
    /reviewed 1 of 2 planned backend files/i,
  );
  assert.throws(
    () =>
      validateDetectArtifact(
        { ...artifact, coverage: { ...artifact.coverage, limit_hit: true } },
        'backend',
        sourceManifest,
      ),
    /hit a limit/i,
  );
  assert.throws(
    () =>
      validateDetectArtifact(
        {
          ...artifact,
          coverage: { ...artifact.coverage, path_set_sha256: 'b'.repeat(64) },
        },
        'backend',
        sourceManifest,
      ),
    /does not match.*source manifest/i,
  );
});

test('an unfinished current round cannot be bypassed by a later round', () => {
  const repoRoot = path.join(os.tmpdir(), 'brightpath-loop-round-guard');
  const state = createEmptyState();
  const firstNodes = createRoundNodes({
    repoRoot,
    roundNumber: 1,
    scopes: ['backend'],
  });
  const first = ensureRound({
    state,
    roundNumber: 1,
    scopes: ['backend'],
    nodes: firstNodes,
    repoRoot,
  });
  first.outcome = 'ZERO';
  state.consecutiveZeroRounds = 1;
  state.zeroStreakFingerprint = first.graphFingerprint;
  const secondNodes = createRoundNodes({
    repoRoot,
    roundNumber: 2,
    scopes: ['backend'],
  });
  ensureRound({
    state,
    roundNumber: 2,
    scopes: ['backend'],
    nodes: secondNodes,
    repoRoot,
  });
  const thirdNodes = createRoundNodes({
    repoRoot,
    roundNumber: 3,
    scopes: ['backend'],
  });

  assert.throws(
    () =>
      ensureRound({
        state,
        roundNumber: 3,
        scopes: ['backend'],
        nodes: thirdNodes,
        repoRoot,
      }),
    /unfinished.*--resume/i,
  );
});

test('changing the scope graph resets the consecutive-zero streak', () => {
  const repoRoot = path.join(os.tmpdir(), 'brightpath-loop-scope-counter');
  const state = createEmptyState();
  const firstNodes = createRoundNodes({
    repoRoot,
    roundNumber: 1,
    scopes: ['backend'],
  });
  const first = ensureRound({
    state,
    roundNumber: 1,
    scopes: ['backend'],
    nodes: firstNodes,
    repoRoot,
  });
  first.outcome = 'ZERO';
  state.consecutiveZeroRounds = 1;
  state.zeroStreakFingerprint = first.graphFingerprint;
  const secondNodes = createRoundNodes({
    repoRoot,
    roundNumber: 2,
    scopes: ['portal'],
  });
  const second = ensureRound({
    state,
    roundNumber: 2,
    scopes: ['portal'],
    nodes: secondNodes,
    repoRoot,
  });

  assert.equal(second.counterBeforeRound, 0);
  assert.equal(state.consecutiveZeroRounds, 0);
  assert.equal(state.zeroStreakFingerprint, null);
});

test('recorded convergence applies only to the same requested scope graph', () => {
  const repoRoot = path.join(os.tmpdir(), 'brightpath-loop-convergence-scope');
  const backendNodes = createRoundNodes({
    repoRoot,
    roundNumber: 2,
    scopes: ['backend'],
  });
  const portalNodes = createRoundNodes({
    repoRoot,
    roundNumber: 3,
    scopes: ['portal'],
  });
  const state = createEmptyState();
  const first = ensureRound({
    state,
    roundNumber: 1,
    scopes: ['backend'],
    nodes: createRoundNodes({ repoRoot, roundNumber: 1, scopes: ['backend'] }),
    repoRoot,
  });
  first.outcome = 'ZERO';
  state.currentRound = 1;
  state.consecutiveZeroRounds = 2;
  state.zeroStreakFingerprint = first.graphFingerprint;

  // INV-VERIFY-053: even an exact matching ZERO streak converges nothing.
  assert.equal(
    hasMatchingConvergence({ state, currentRound: first, nodes: backendNodes }),
    false,
  );
  assert.equal(
    hasMatchingConvergence({ state, currentRound: first, nodes: portalNodes }),
    false,
  );
  assert.equal(
    resetMismatchedConvergence({
      state,
      currentRound: first,
      nodes: portalNodes,
    }),
    false,
  );
  assert.equal(state.consecutiveZeroRounds, 0);
  assert.equal(state.zeroStreakFingerprint, null);
});

test('until-clean converges only on a COMPLETE INV-VERIFY-053 decision', async () => {
  const complete = await convergenceVerdict({
    run: async () => ({ stdout: '{"decision":"COMPLETE","reasons":[]}', failed: false }),
  });
  assert.deepEqual(complete, { decision: 'COMPLETE', reasons: [] });
  assert.equal(reportConvergence(complete), true);
  assert.equal(process.exitCode, undefined);
});

test('until-clean refuses PENDING-GATE, NOT_COMPLETE, crashes and unreadable output', async () => {
  const pending = {
    stdout: '{"decision":"PENDING-GATE","reasons":["ci-local-gates PASS is not recorded"]}',
    failed: true,
  };
  const cases = [
    { run: async () => pending, decision: 'PENDING-GATE' },
    {
      run: async () => ({ stdout: '{"decision":"NOT_COMPLETE","reasons":["stale receipt"]}', failed: true }),
      decision: 'NOT_COMPLETE',
    },
    {
      run: async () => ({ stdout: '{"decision":"COMPLETE","reasons":[]}', failed: true }),
      decision: 'NOT_COMPLETE',
    },
    { run: async () => ({ stdout: 'Traceback', failed: true }), decision: 'NOT_COMPLETE' },
    { run: async () => { throw new Error('python3 missing'); }, decision: 'NOT_COMPLETE' },
  ];
  for (const { run, decision } of cases) {
    const verdict = await convergenceVerdict({ run });
    assert.equal(verdict.decision, decision);
    assert.notEqual(verdict.decision, 'COMPLETE');
    assert.equal(reportConvergence(verdict), false);
  }
  assert.equal(process.exitCode, 1);
  process.exitCode = undefined;
});

test('the durable run lock rejects a concurrent mutating orchestrator', async (t) => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), 'brightpath-loop-lock-'));
  t.after(() => rm(repoRoot, { recursive: true, force: true }));
  const first = await acquireRunLock(repoRoot);
  await assert.rejects(acquireRunLock(repoRoot), /active with PID/i);
  await first.release();

  const next = await acquireRunLock(repoRoot);
  await next.release();
});
