import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const STATE_VERSION = 1;
export const EMPTY_STATE = Object.freeze({
  version: STATE_VERSION,
  currentRound: null,
  consecutiveZeroRounds: 0,
  zeroStreakFingerprint: null,
  rounds: {},
});

function clone(value) {
  return structuredClone(value);
}

function nowIso(now = () => new Date()) {
  const value = now();
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

export function createEmptyState() {
  return clone(EMPTY_STATE);
}

export function defaultStatePath(repoRoot) {
  return path.join(repoRoot, '.loop-graph', 'state.json');
}

export async function readState(statePath) {
  let text;
  try {
    text = await readFile(statePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return createEmptyState();
    throw error;
  }

  if (text.trim() === '') return createEmptyState();

  let state;
  try {
    state = JSON.parse(text);
  } catch (error) {
    throw new Error(`State file ${statePath} is not valid JSON: ${error.message}`);
  }
  if (state.version !== STATE_VERSION || typeof state.rounds !== 'object' || !state.rounds) {
    throw new Error(`State file ${statePath} has an unsupported shape or version`);
  }
  if (!Number.isInteger(state.consecutiveZeroRounds) || state.consecutiveZeroRounds < 0) {
    throw new Error(`State file ${statePath} has an invalid consecutiveZeroRounds value`);
  }
  state.zeroStreakFingerprint ??= null;
  return state;
}

export async function writeStateAtomic(statePath, state) {
  await mkdir(path.dirname(statePath), { recursive: true });
  const temporaryPath = `${statePath}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  await rename(temporaryPath, statePath);
}

export function graphFingerprint(nodes) {
  const shape = nodes.map((node) => ({
    id: node.id,
    deps: [...(node.deps ?? [])].sort(),
    kind: node.kind ?? null,
    exclusiveGroup: node.exclusiveGroup ?? null,
  }));
  return createHash('sha256').update(JSON.stringify(shape)).digest('hex');
}

export function ensureRound({
  state,
  roundNumber,
  scopes,
  nodes,
  repoRoot,
  now = () => new Date(),
}) {
  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    throw new TypeError('roundNumber must be a positive integer');
  }
  if (state.currentRound !== null && roundNumber < state.currentRound) {
    throw new Error(
      `Cannot run older round ${roundNumber}; current state is at round ${state.currentRound}`,
    );
  }

  const key = String(roundNumber);
  const fingerprint = graphFingerprint(nodes);
  const existing = state.rounds[key];
  if (existing) {
    if (JSON.stringify(existing.scopes) !== JSON.stringify(scopes)) {
      throw new Error(
        `Round ${roundNumber} was created for scopes ${existing.scopes.join(',')}, ` +
          `not ${scopes.join(',')}`,
      );
    }
    if (existing.graphFingerprint !== fingerprint) {
      throw new Error(`Round ${roundNumber} DAG shape differs from its persisted state`);
    }
    state.currentRound = roundNumber;
    return existing;
  }

  if (state.currentRound !== null) {
    const current = state.rounds[String(state.currentRound)];
    if (!current) {
      throw new Error(`State is missing its current round ${state.currentRound}`);
    }
    if (current.outcome === null) {
      throw new Error(
        `Round ${current.number} is unfinished; use --resume before starting round ${roundNumber}`,
      );
    }
    if (roundNumber !== current.number + 1) {
      throw new Error(`Next round must be ${current.number + 1}, not ${roundNumber}`);
    }
  }

  const sameStreakGraph =
    state.consecutiveZeroRounds > 0 && state.zeroStreakFingerprint === fingerprint;
  if (!sameStreakGraph) {
    state.consecutiveZeroRounds = 0;
    state.zeroStreakFingerprint = null;
  }

  const roundDir = path.join(repoRoot, '.loop-graph', `round-${roundNumber}`);
  const nodeStates = Object.fromEntries(
    nodes.map((node) => [
      node.id,
      {
        status: 'PENDING',
        startedAt: null,
        endedAt: null,
        exitCode: null,
        signal: null,
        timedOut: false,
        error: null,
        skipReason: null,
        processGroupId: null,
        hostBootMarker: null,
        cleanupIncomplete: false,
        logPath: path.relative(repoRoot, node.logPath),
        attempts: [],
      },
    ]),
  );
  const createdAt = nowIso(now);
  const round = {
    number: roundNumber,
    scopes: [...scopes],
    graphFingerprint: fingerprint,
    createdAt,
    startedAt: null,
    endedAt: null,
    outcome: null,
    confirmedFindings: null,
    artifactError: null,
    counterBeforeRound: state.consecutiveZeroRounds,
    counterAfterRound: null,
    reportPath: path.relative(repoRoot, path.join(roundDir, 'report.md')),
    nodes: nodeStates,
  };
  state.rounds[key] = round;
  state.currentRound = roundNumber;
  return round;
}

export function resetRoundForResume(round) {
  for (const nodeState of Object.values(round.nodes)) {
    if (nodeState.status === 'SUCCEEDED') continue;
    Object.assign(nodeState, {
      status: 'PENDING',
      startedAt: null,
      endedAt: null,
      exitCode: null,
      signal: null,
      timedOut: false,
      error: null,
      skipReason: null,
      processGroupId: null,
      hostBootMarker: null,
      cleanupIncomplete: false,
    });
  }
  round.startedAt ??= new Date().toISOString();
  round.endedAt = null;
  round.outcome = null;
  round.confirmedFindings = null;
  round.artifactError = null;
  round.counterAfterRound = null;
}

export function invalidateNodeAndDescendants({ round, nodeId, nodes, reason }) {
  const dependents = new Map(nodes.map((node) => [node.id, []]));
  for (const node of nodes) {
    for (const dependencyId of node.deps ?? []) {
      dependents.get(dependencyId).push(node.id);
    }
  }
  const queue = [nodeId];
  const seen = new Set();
  while (queue.length > 0) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const nodeState = round.nodes[id];
    Object.assign(nodeState, {
      status: 'PENDING',
      startedAt: null,
      endedAt: null,
      exitCode: null,
      signal: null,
      timedOut: false,
      error: id === nodeId ? reason : `Invalidated because ${nodeId} must rerun`,
      skipReason: null,
      processGroupId: null,
      hostBootMarker: null,
      cleanupIncomplete: false,
    });
    queue.push(...dependents.get(id));
  }
  round.outcome = null;
  round.endedAt = null;
  round.confirmedFindings = null;
  round.artifactError = null;
  round.counterAfterRound = null;
}

export function createStateTransitionWriter({ state, round, statePath }) {
  let writeTail = Promise.resolve();
  return {
    onTransition(nodeId, nodeState) {
      round.nodes[nodeId] = {
        ...round.nodes[nodeId],
        ...clone(nodeState),
      };
      writeTail = writeTail.then(() => writeStateAtomic(statePath, state));
      return writeTail;
    },
    flush() {
      return writeTail;
    },
  };
}

export function classifyRound({ nodes, nodeStates, confirmedCount, artifactError = null }) {
  const statuses = nodes.map((node) => nodeStates[node.id]?.status ?? 'MISSING');
  const everyNodeSucceeded = statuses.every((status) => status === 'SUCCEEDED');
  const gatesSucceeded = nodes
    .filter((node) => node.kind === 'gate')
    .every((node) => nodeStates[node.id]?.status === 'SUCCEEDED');

  // This is deliberately stricter than "no confirmed findings". A missing,
  // crashed, timed-out, failed, or skipped node makes the evidence incomplete,
  // so the round is INDETERMINATE and must never advance the clean streak.
  if (!everyNodeSucceeded || !gatesSucceeded || artifactError !== null) {
    return 'INDETERMINATE';
  }
  return confirmedCount === 0 ? 'ZERO' : 'FINDINGS';
}

export function finalizeRoundState({
  state,
  round,
  nodes,
  nodeStates,
  confirmedCount,
  artifactError = null,
  now = () => new Date(),
}) {
  const outcome = classifyRound({
    nodes,
    nodeStates,
    confirmedCount,
    artifactError,
  });
  const counterAfterRound = outcome === 'ZERO' ? round.counterBeforeRound + 1 : 0;

  round.nodes = clone(nodeStates);
  round.outcome = outcome;
  round.confirmedFindings =
    artifactError === null && Number.isInteger(confirmedCount) ? confirmedCount : null;
  round.artifactError = artifactError;
  round.counterAfterRound = counterAfterRound;
  round.endedAt = nowIso(now);
  state.currentRound = round.number;
  state.consecutiveZeroRounds = counterAfterRound;
  state.zeroStreakFingerprint = outcome === 'ZERO' ? round.graphFingerprint : null;

  return { outcome, counterAfterRound };
}

export function renderRoundReport({ round, nodes }) {
  const reportCell = (value) =>
    String(value ?? '—')
      .replaceAll('|', '\\|')
      .replaceAll(/\s+/g, ' ')
      .trim();
  const lines = [
    `# Loop graph round ${round.number}`,
    '',
    `- Outcome: **${round.outcome ?? 'PENDING'}**`,
    `- Confirmed findings: ${round.confirmedFindings ?? 'unknown'}`,
    `- Consecutive zero-finding rounds: ${round.counterAfterRound ?? 'not finalized'}`,
    `- Started: ${round.startedAt ?? 'not started'}`,
    `- Ended: ${round.endedAt ?? 'not ended'}`,
  ];
  if (round.artifactError) {
    lines.push(`- Artifact validation: ${round.artifactError}`);
  }

  lines.push(
    '',
    '| Node | Status | Exit | Timed out | Detail | Log |',
    '|---|---|---:|---|---|---|',
  );
  for (const node of nodes) {
    const state = round.nodes[node.id] ?? {};
    const exit = state.exitCode === null || state.exitCode === undefined ? '—' : state.exitCode;
    const detail = reportCell(state.error ?? state.skipReason);
    lines.push(
      `| \`${node.id}\` | ${state.status ?? 'MISSING'} | ${exit} | ` +
        `${state.timedOut ? 'yes' : 'no'} | ${detail} | ` +
        `\`${state.logPath ?? node.logPath}\` |`,
    );
  }

  lines.push(
    '',
    '> ZERO is recorded only when every DAG node and every gate succeeded and all verifier ' +
      'artifacts were valid with no CONFIRMED findings. Any incomplete evidence is INDETERMINATE.',
    '',
  );
  return lines.join('\n');
}
