/**
 * Mutation-sensitive proof for the fail-closed archived workflow reducer.
 *
 * Run: node --test --test-reporter=tap scripts/masterpiece/recover-clause-workflow.test.mjs
 */

import { mkdtempSync } from '../test-temp-root.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RECOVER = path.join(HERE, 'recover-clause-workflow.mjs');
const CLAUSE = 'INV-TRUTH-001';

function git(root, args) {
  const result = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function structuredOutput(input) {
  const prompt = Array.isArray(input.violations)
    ? `YOUR CLAUSE: ${input.clause}`
    : `ADVERSARIAL VERIFIER for clause ${input.clause}`;
  return `${JSON.stringify({
    type: 'user',
    message: { content: prompt },
  })}\n${JSON.stringify({
    message: {
      content: [{ type: 'tool_use', name: 'StructuredOutput', input }],
    },
  })}\n`;
}

function candidate(file = 'backend/src/example.ts', line = 10) {
  return {
    file,
    line,
    severity: 'HIGH',
    mechanism: `wrong result at ${file}:${line}`,
    trigger: 'A concrete request reaches this branch.',
  };
}

function verdict(found, value = 'CONFIRMED') {
  return {
    file: found.file,
    line: found.line,
    severity: found.severity,
    verdict: value,
    evidence: `Read ${found.file}:${found.line}.`,
    mechanism: found.mechanism,
    trigger: found.trigger,
  };
}

function makeFixture({
  candidates = [candidate()],
  sweepState = 'done',
  includeSweep = true,
  verifierState = 'done',
  verifierVerdicts = null,
  includeVerifier = true,
} = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'clause-recovery-'));
  const source = path.join(root, 'source');
  const archive = path.join(root, 'archive');
  const transcripts = path.join(archive, 'transcripts');
  const workflowPath = path.join(archive, 'workflow.json');
  const outputPath = path.join(root, 'evidence', 'inventory.json');
  mkdirSync(source, { recursive: true });
  mkdirSync(transcripts, { recursive: true });
  writeFileSync(path.join(source, 'input.txt'), 'source-bound fixture\n');
  git(source, ['init', '-q']);
  git(source, ['add', '.']);
  git(source, ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '-qm', 'fixture']);
  const head = git(source, ['rev-parse', 'HEAD']);

  const workflowProgress = [];
  if (includeSweep) {
    workflowProgress.push({
      type: 'workflow_agent',
      index: 1,
      label: `sweep:${CLAUSE}`,
      state: sweepState,
      attempt: 1,
      agentId: 'sweep-agent',
      ...(sweepState === 'error' ? { error: 'simulated sweep error' } : {}),
    });
    writeFileSync(path.join(transcripts, 'agent-sweep-agent.jsonl'), structuredOutput({
      clause: CLAUSE,
      coverage: 'examined the complete fixture',
      violations: candidates,
    }));
  }
  if (includeVerifier && candidates.length > 0) {
    workflowProgress.push({
      type: 'workflow_agent',
      index: 2,
      label: `verify:${CLAUSE}`,
      state: verifierState,
      attempt: 1,
      agentId: 'verify-agent',
      ...(verifierState === 'error' ? { error: 'simulated verifier error' } : {}),
    });
    writeFileSync(path.join(transcripts, 'agent-verify-agent.jsonl'), structuredOutput({
      clause: CLAUSE,
      verdicts: verifierVerdicts ?? candidates.map((item) => verdict(item)),
    }));
  }
  const workflow = {
    runId: 'wf_fixture',
    status: 'completed',
    args: [CLAUSE],
    script: `const REPO = ${JSON.stringify(source)}\nconst GROUND = \`HEAD is ${head}.\`\n`,
    workflowProgress,
    // Deliberately clean-looking aggregate. The importer must never trust it.
    result: {
      total_confirmed: 0,
      confirmed: [],
      per_clause: [{ clause: CLAUSE, confirmed: 0, refuted: 0 }],
    },
  };
  writeFileSync(workflowPath, JSON.stringify(workflow));
  return { root, workflowPath, transcripts, outputPath };
}

function runFixture(fixture) {
  const result = spawnSync(process.execPath, [
    RECOVER,
    '--workflow', fixture.workflowPath,
    '--transcripts', fixture.transcripts,
    '--output', fixture.outputPath,
  ], { encoding: 'utf8' });
  assert.equal(existsSync(fixture.outputPath), true, result.stderr);
  const inventory = JSON.parse(readFileSync(fixture.outputPath, 'utf8'));
  const leftovers = readdirSync(path.dirname(fixture.outputPath))
    .filter((name) => name.includes('.tmp-'));
  assert.deepEqual(leftovers, [], 'atomic writer left a temporary receipt behind');
  return { result, inventory };
}

function cleanup(fixture) {
  rmSync(fixture.root, { recursive: true, force: true });
}

test('a terminal sweep and one exact disposition per candidate is COMPLETE', () => {
  const fixture = makeFixture();
  try {
    const { result, inventory } = runFixture(fixture);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(inventory.status, 'COMPLETE');
    assert.equal(inventory.counts.recovered_candidates, 1);
    assert.equal(inventory.counts.matched_dispositions, 1);
    assert.equal(inventory.issues.length, 0);
    assert.match(inventory.source.binding_sha256, /^[0-9a-f]{64}$/);
    assert.match(inventory.workflow.digests.workflow_file_sha256, /^[0-9a-f]{64}$/);
  } finally {
    cleanup(fixture);
  }
});

test('a verifier error plus the workflow fallback [] remains INDETERMINATE', () => {
  const found = candidate();
  const fixture = makeFixture({
    candidates: [found],
    verifierState: 'error',
    verifierVerdicts: [],
  });
  try {
    const { result, inventory } = runFixture(fixture);
    assert.equal(result.status, 2);
    assert.equal(inventory.status, 'INDETERMINATE');
    assert.ok(inventory.issue_counts.VERIFIER_FAILED >= 1);
    assert.ok(inventory.issue_counts.MISSING_VERDICT >= 1);
    assert.equal(inventory.counts.matched_dispositions, 0);
  } finally {
    cleanup(fixture);
  }
});

test('a missing declared sweep remains INDETERMINATE', () => {
  const fixture = makeFixture({ includeSweep: false, includeVerifier: false });
  try {
    const { result, inventory } = runFixture(fixture);
    assert.equal(result.status, 2);
    assert.equal(inventory.status, 'INDETERMINATE');
    assert.equal(inventory.issue_counts.MISSING_SWEEP_TASK, 1);
    assert.equal(inventory.issue_counts.SWEEP_OUTPUT_COUNT, 1);
  } finally {
    cleanup(fixture);
  }
});

test('a dropped candidate verdict remains INDETERMINATE', () => {
  const found = [candidate('a.ts', 1), candidate('b.ts', 2)];
  const fixture = makeFixture({ candidates: found, verifierVerdicts: [verdict(found[0])] });
  try {
    const { result, inventory } = runFixture(fixture);
    assert.equal(result.status, 2);
    assert.equal(inventory.status, 'INDETERMINATE');
    assert.equal(inventory.issue_counts.MISSING_VERDICT, 1);
    assert.equal(inventory.counts.matched_dispositions, 1);
  } finally {
    cleanup(fixture);
  }
});

test('a duplicate candidate verdict remains INDETERMINATE', () => {
  const found = candidate();
  const fixture = makeFixture({
    candidates: [found],
    verifierVerdicts: [verdict(found), verdict(found)],
  });
  try {
    const { result, inventory } = runFixture(fixture);
    assert.equal(result.status, 2);
    assert.equal(inventory.status, 'INDETERMINATE');
    assert.equal(inventory.issue_counts.DUPLICATE_VERDICT, 1);
    assert.equal(inventory.counts.matched_dispositions, 2);
  } finally {
    cleanup(fixture);
  }
});
