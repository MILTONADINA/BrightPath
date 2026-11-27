#!/usr/bin/env node

import { execFile, spawn } from 'node:child_process';
import { closeSync, openSync, readFileSync, statSync } from 'node:fs';
import {
  appendFile,
  mkdir,
  open as openFile,
  readFile,
  rename,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { graphFanOut, runGraph, topologicalOrder } from './graph.mjs';
import {
  collectConfirmedFindings,
  createRoundNodes,
  DEFAULT_SCOPES,
  validatePersistedArtifacts,
  writeRoundSchemas,
} from './nodes.mjs';
import {
  createStateTransitionWriter,
  defaultStatePath,
  ensureRound,
  finalizeRoundState,
  graphFingerprint,
  invalidateNodeAndDescendants,
  readState,
  renderRoundReport,
  resetRoundForResume,
  writeStateAtomic,
} from './state.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const DEFAULT_CONCURRENCY = 5;
const STALE_PROCESS_MAX_AGE_MS = 60 * 60 * 1000;

function hostBootMarker() {
  try {
    return `linux:${readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()}`;
  } catch {
    for (const candidate of ['/private/var/run', '/var/run']) {
      try {
        const metadata = statSync(candidate);
        return `fs:${metadata.dev}:${metadata.ino}:${metadata.birthtimeMs || metadata.mtimeMs}`;
      } catch {
        // Try the next platform-specific boot-lifetime path.
      }
    }
    // Boot identity is defense in depth. The age and live-group checks below
    // remain conservative when the platform exposes no safe marker.
    return null;
  }
}

const HOST_BOOT_MARKER = hostBootMarker();

function usage() {
  return `Usage:
  node scripts/loop-graph/run.mjs --round N [--concurrency N] [--scopes a,b,c]
  node scripts/loop-graph/run.mjs --until-clean   (decision only, INV-VERIFY-053)
  node scripts/loop-graph/run.mjs --status [--scopes a,b,c]
  node scripts/loop-graph/run.mjs --dry-run [--concurrency N] [--scopes a,b,c]
  node scripts/loop-graph/run.mjs --resume [--concurrency N]

Defaults:
  concurrency: ${DEFAULT_CONCURRENCY}
  scopes: ${DEFAULT_SCOPES.join(',')}`;
}

export function parseArgs(argv) {
  const options = {
    mode: null,
    round: null,
    concurrency: DEFAULT_CONCURRENCY,
    scopes: null,
  };

  const selectMode = (mode) => {
    if (options.mode) throw new Error(`Choose one mode; got --${options.mode} and --${mode}`);
    options.mode = mode;
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--round') {
      selectMode('round');
      const value = argv[++index];
      if (!value) throw new Error('--round requires a number');
      options.round = Number(value);
    } else if (argument === '--until-clean') {
      selectMode('until-clean');
    } else if (argument === '--status') {
      selectMode('status');
    } else if (argument === '--dry-run') {
      selectMode('dry-run');
    } else if (argument === '--resume') {
      selectMode('resume');
    } else if (argument === '--concurrency') {
      const value = argv[++index];
      if (!value) throw new Error('--concurrency requires a number');
      options.concurrency = Number(value);
    } else if (argument === '--scopes') {
      const value = argv[++index];
      if (!value) throw new Error('--scopes requires a comma-separated list');
      options.scopes = [...new Set(value.split(',').map((entry) => entry.trim()).filter(Boolean))];
    } else if (argument === '--help' || argument === '-h') {
      selectMode('help');
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  if (!options.mode) throw new Error(`A mode is required.\n\n${usage()}`);
  if (!Number.isInteger(options.concurrency) || options.concurrency < 1) {
    throw new Error('--concurrency must be a positive integer');
  }
  if (options.mode === 'round' && (!Number.isInteger(options.round) || options.round < 1)) {
    throw new Error('--round must be a positive integer');
  }
  if (options.scopes?.length === 0) throw new Error('--scopes must contain at least one scope');
  return options;
}

function describeNode(node, status = 'PENDING') {
  const deps = node.deps.length === 0 ? 'root' : `after ${node.deps.join(', ')}`;
  const mutex = node.exclusiveGroup ? `; mutex=${node.exclusiveGroup}` : '';
  return `${node.id.padEnd(18)} ${status.padEnd(13)} ${deps}${mutex}`;
}

export function printDag({ nodes, statuses = {}, heading = 'DAG' }) {
  const order = topologicalOrder(nodes);
  const fanOut = new Map(graphFanOut(nodes).map((entry) => [entry.id, entry.dependents]));
  console.log(heading);
  console.log('Topological order:');
  for (const [index, id] of order.entries()) {
    console.log(`  ${String(index + 1).padStart(2)}. ${id}`);
  }
  console.log('Nodes and fan-out:');
  for (const id of order) {
    const node = nodes.find((candidate) => candidate.id === id);
    const children = fanOut.get(id);
    console.log(`  ${describeNode(node, statuses[id]?.status ?? 'PENDING')}`);
    console.log(`    -> ${children.length > 0 ? children.join(', ') : '(none)'}`);
  }
}

async function appendLogLine(logPath, line) {
  await mkdir(path.dirname(logPath), { recursive: true });
  await appendFile(logPath, `${line}\n`, 'utf8');
}

function killProcessGroup(pid, signal) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  try {
    process.kill(-pid, signal);
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}

function processExists(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    if (error.code === 'EPERM') return true;
    throw error;
  }
}

export async function acquireRunLock(repoRoot) {
  const loopDir = path.join(repoRoot, '.loop-graph');
  const lockPath = path.join(loopDir, 'run.lock');
  await mkdir(loopDir, { recursive: true });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const token = `${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    let handle;
    try {
      handle = await openFile(lockPath, 'wx', 0o600);
      await handle.writeFile(
        `${JSON.stringify({ pid: process.pid, token, startedAt: new Date().toISOString() })}\n`,
        'utf8',
      );
      await handle.sync();
      return {
        async release() {
          await handle.close();
          try {
            const owner = JSON.parse(await readFile(lockPath, 'utf8'));
            if (owner.token === token) await unlink(lockPath);
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
          }
        },
      };
    } catch (error) {
      if (handle) await handle.close().catch(() => {});
      if (error.code !== 'EEXIST') throw error;

      let owner = null;
      try {
        owner = JSON.parse(await readFile(lockPath, 'utf8'));
      } catch {
        let metadata;
        try {
          metadata = await stat(lockPath);
        } catch (statError) {
          if (statError.code === 'ENOENT') continue;
          throw statError;
        }
        if (Date.now() - metadata.mtimeMs < 2_000) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          continue;
        }
      }

      if (owner && Number.isInteger(owner.pid) && processExists(owner.pid)) {
        throw new Error(`Another loop-graph process is active with PID ${owner.pid}`);
      }
      try {
        await unlink(lockPath);
      } catch (unlinkError) {
        if (unlinkError.code !== 'ENOENT') throw unlinkError;
      }
    }
  }
  throw new Error(`Could not acquire loop-graph lock ${lockPath}`);
}

function processGroupExists(processGroupId) {
  try {
    process.kill(-processGroupId, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    if (error.code === 'EPERM') return true;
    throw error;
  }
}

async function waitForProcessGroupExit(processGroupId, timeoutMs = 3_000) {
  const deadline = Date.now() + timeoutMs;
  while (processGroupExists(processGroupId)) {
    if (Date.now() >= deadline) {
      throw new Error(`Process group ${processGroupId} survived SIGKILL`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

async function terminateStaleProcessGroups(round, nodes) {
  const stale = Object.entries(round.nodes).filter(
    ([, nodeState]) =>
      (nodeState.status === 'RUNNING' || nodeState.cleanupIncomplete === true) &&
      Number.isInteger(nodeState.processGroupId) &&
      nodeState.processGroupId > 0,
  );
  const live = [];
  for (const [nodeId, nodeState] of stale) {
    const processGroupId = nodeState.processGroupId;
    if (nodeState.hostBootMarker !== HOST_BOOT_MARKER) {
      nodeState.processGroupId = null;
      nodeState.hostBootMarker = null;
      nodeState.cleanupIncomplete = false;
      continue;
    }
    if (!processGroupExists(processGroupId)) {
      nodeState.processGroupId = null;
      nodeState.hostBootMarker = null;
      nodeState.cleanupIncomplete = false;
      continue;
    }
    const started = Date.parse(nodeState.startedAt);
    if (
      processGroupId === process.pid ||
      !Number.isFinite(started) ||
      Date.now() - started > STALE_PROCESS_MAX_AGE_MS
    ) {
      throw new Error(
        `Refusing to kill stale process group ${processGroupId} for ${nodeId}; ` +
          'its recorded identity is too old or unsafe. Inspect it before resuming.',
      );
    }
    const node = nodes.find((candidate) => candidate.id === nodeId);
    await appendLogLine(
      node.logPath,
      `[orchestrator] cleaning stale process group ${processGroupId} before resume`,
    );
    killProcessGroup(processGroupId, 'SIGTERM');
    live.push({ processGroupId, nodeState });
  }

  if (live.length > 0) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    for (const { processGroupId, nodeState } of live) {
      killProcessGroup(processGroupId, 'SIGKILL');
      await waitForProcessGroupExit(processGroupId);
      nodeState.processGroupId = null;
      nodeState.hostBootMarker = null;
      nodeState.cleanupIncomplete = false;
    }
  }
}

function spawnExecutionHandle({ node, invocation, attempt }) {
  const logFd = openSync(node.logPath, 'a');
  const devNullFd = openSync('/dev/null', 'r');
  let child;
  try {
    child = spawn(invocation.command, invocation.args, {
      cwd: invocation.cwd,
      detached: true,
      env: process.env,
      // Pass an explicit /dev/null descriptor. codex exec otherwise waits on
      // non-TTY stdin and can deadlock the first graph node.
      stdio: [devNullFd, logFd, logFd],
    });
  } finally {
    closeSync(devNullFd);
    closeSync(logFd);
  }

  let killPromise = null;
  const completion = new Promise((resolve) => {
    let spawnError = null;
    child.once('error', (error) => {
      spawnError = error;
    });
    child.once('close', async (exitCode, signal) => {
      let error = spawnError?.message ?? null;
      if (exitCode === 0 && signal === null && !error && invocation.finalize) {
        try {
          await invocation.finalize();
        } catch (finalizeError) {
          error = `Output validation failed: ${finalizeError.message}`;
          await appendLogLine(node.logPath, `[orchestrator] ${error}`);
        }
      }
      resolve({ exitCode, signal, error });
    });
  });

  return {
    pid: child.pid,
    processGroupId: child.pid,
    hostBootMarker: HOST_BOOT_MARKER,
    completion,
    killGroup(reason) {
      if (killPromise) return killPromise;
      killPromise = (async () => {
        await appendLogLine(
          node.logPath,
          `[orchestrator] killing process group ${child.pid} after ${reason}`,
        );
        killProcessGroup(child.pid, 'SIGTERM');
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        // Escalate the whole group even when the direct child has already
        // closed. A TERM-resistant descendant may otherwise survive and race
        // the next worktree writer.
        killProcessGroup(child.pid, 'SIGKILL');
        await waitForProcessGroupExit(child.pid);
      })();
      return killPromise;
    },
  };
}

async function writeTextAtomic(targetPath, text) {
  await mkdir(path.dirname(targetPath), { recursive: true });
  const temporaryPath = `${targetPath}.${process.pid}.tmp`;
  await writeFile(temporaryPath, text, 'utf8');
  await rename(temporaryPath, targetPath);
}

export function createNodeExecutor({ round, nodes, reportPath }) {
  return async (node, { attempt, states, abortSignal }) => {
    await appendLogLine(
      node.logPath,
      `[orchestrator] ${new Date().toISOString()} attempt=${attempt} phase=${node.phase}`,
    );

    const canceledHandle = () => ({
      completion: Promise.resolve({
        exitCode: null,
        signal: null,
        error: 'Execution canceled before child spawn',
      }),
      killGroup: () => {},
    });
    if (abortSignal?.aborted) return canceledHandle();

    if (node.kind === 'report') {
      const provisionalRound = {
        ...round,
        nodes: structuredClone(states),
        outcome: null,
        confirmedFindings: null,
        counterAfterRound: null,
      };
      const completion = (async () => {
        // The dependency receipt check can become stale before this node is
        // scheduled. Revalidate inside the report operation so a tracked edit
        // in that gap cannot produce a SUCCEEDED report.
        const invalid = await validatePersistedArtifacts(nodes, states);
        if (invalid.length > 0) {
          throw new Error(
            `Evidence became stale before report: ${invalid
              .map(({ nodeId, error }) => `${nodeId}: ${error}`)
              .join('; ')}`,
          );
        }
        await writeTextAtomic(
          reportPath,
          renderRoundReport({ round: provisionalRound, nodes }),
        );
      })().then(
        () => ({ exitCode: 0, signal: null, error: null }),
        (error) => ({ exitCode: null, signal: null, error: error.message }),
      );
      return { completion, killGroup: () => {} };
    }

    let invocation;
    try {
      invocation = await node.invocation({ attempt, states, abortSignal });
    } catch (error) {
      await appendLogLine(node.logPath, `[orchestrator] invocation failed: ${error.message}`);
      return {
        completion: Promise.resolve({
          exitCode: null,
          signal: null,
          error: error.message,
        }),
        killGroup: () => {},
      };
    }
    if (abortSignal?.aborted) return canceledHandle();

    if (invocation.noopReason) {
      await appendLogLine(node.logPath, `[orchestrator] ${invocation.noopReason}`);
      return {
        completion: Promise.resolve({ exitCode: 0, signal: null, error: null }),
        killGroup: () => {},
      };
    }

    if (node.kind === 'gate') {
      await appendLogLine(node.logPath, `[orchestrator] command: ${node.displayCommand}`);
    } else {
      await appendLogLine(
        node.logPath,
        `[orchestrator] command: codex exec --sandbox ${node.sandbox} (prompt omitted)`,
      );
    }
    if (abortSignal?.aborted) return canceledHandle();
    return spawnExecutionHandle({ node, invocation, attempt });
  };
}

function installAbortHandlers(controller) {
  let interruptedBy = null;
  const handlers = new Map();
  for (const signal of ['SIGINT', 'SIGTERM']) {
    const handler = () => {
      interruptedBy = signal;
      controller.abort(new Error(`Received ${signal}`));
    };
    handlers.set(signal, handler);
    process.once(signal, handler);
  }
  return {
    interruptedBy: () => interruptedBy,
    remove() {
      for (const [signal, handler] of handlers) process.removeListener(signal, handler);
    },
  };
}

function statusesFromRound(round) {
  return Object.fromEntries(
    Object.entries(round.nodes).map(([id, nodeState]) => [id, structuredClone(nodeState)]),
  );
}

export async function runOneRound({
  repoRoot = REPO_ROOT,
  state,
  statePath,
  roundNumber,
  scopes,
  concurrency,
}) {
  const nodes = createRoundNodes({ repoRoot, roundNumber, scopes });
  const round = ensureRound({ state, roundNumber, scopes, nodes, repoRoot });
  const roundDir = path.join(repoRoot, '.loop-graph', `round-${roundNumber}`);
  const reportPath = path.join(roundDir, 'report.md');

  await mkdir(roundDir, { recursive: true });
  await writeRoundSchemas(nodes);
  await terminateStaleProcessGroups(round, nodes);

  const invalidArtifacts = await validatePersistedArtifacts(nodes, round.nodes);
  for (const invalid of invalidArtifacts) {
    invalidateNodeAndDescendants({
      round,
      nodeId: invalid.nodeId,
      nodes,
      reason: invalid.error,
    });
  }
  if (invalidArtifacts.length > 0) {
    state.consecutiveZeroRounds = round.counterBeforeRound;
    state.zeroStreakFingerprint =
      round.counterBeforeRound > 0 ? round.graphFingerprint : null;
  }
  resetRoundForResume(round);
  await writeStateAtomic(statePath, state);

  const transitionWriter = createStateTransitionWriter({ state, round, statePath });
  const abortController = new AbortController();
  const abortHandlers = installAbortHandlers(abortController);
  let nodeStates;
  try {
    nodeStates = await runGraph({
      nodes,
      concurrency,
      executor: createNodeExecutor({ round, nodes, reportPath }),
      initialNodeStates: statusesFromRound(round),
      onTransition: transitionWriter.onTransition,
      abortSignal: abortController.signal,
    });
    await transitionWriter.flush();
  } finally {
    abortHandlers.remove();
  }

  let confirmed = [];
  let artifactError = null;
  try {
    confirmed = await collectConfirmedFindings(nodes, nodeStates);
  } catch (error) {
    artifactError = error.message;
  }

  finalizeRoundState({
    state,
    round,
    nodes,
    nodeStates,
    confirmedCount: confirmed.length,
    artifactError,
  });

  try {
    await writeTextAtomic(reportPath, renderRoundReport({ round, nodes }));
  } catch (error) {
    const reportState = nodeStates.report;
    Object.assign(reportState, {
      status: 'FAILED',
      endedAt: new Date().toISOString(),
      exitCode: reportState.exitCode ?? null,
      error: `Final report write failed: ${error.message}`,
    });
    finalizeRoundState({
      state,
      round,
      nodes,
      nodeStates,
      confirmedCount: confirmed.length,
      artifactError: `Final report write failed: ${error.message}`,
    });
    await writeStateAtomic(statePath, state);
    throw error;
  }

  // Outcome finalization is unconditional. The report DAG node is correctly
  // SKIPPED when a gate fails, but the harness must still persist INDETERMINATE
  // and reset the clean streak instead of silently treating missing evidence as
  // zero findings.
  await writeStateAtomic(statePath, state);
  if (round.nodes.report.status === 'SKIPPED') {
    await appendLogLine(
      nodes.find((node) => node.id === 'report').logPath,
      '[orchestrator] report node skipped; wrote indeterminate report during finalization',
    );
  }

  return {
    round,
    nodes,
    interruptedBy: abortHandlers.interruptedBy(),
  };
}

function chooseScopes(options, state) {
  if (options.scopes) return options.scopes;
  if (state.currentRound !== null) {
    return state.rounds[String(state.currentRound)]?.scopes ?? [...DEFAULT_SCOPES];
  }
  return [...DEFAULT_SCOPES];
}

// INV-VERIFY-053: a streak of ZERO rounds never converges a module. The only
// convergence verdict is scripts/masterpiece/convergence_decision.py (see
// convergenceVerdict below); this function is kept so resets stay exact.
export function hasMatchingConvergence() {
  return false;
}

export function resetMismatchedConvergence({ state, currentRound, nodes }) {
  const matches = hasMatchingConvergence({ state, currentRound, nodes });
  if (!matches && state.consecutiveZeroRounds >= 2) {
    state.consecutiveZeroRounds = 0;
    state.zeroStreakFingerprint = null;
  }
  return matches;
}

async function statusCommand(options, statePath) {
  const state = await readState(statePath);
  const scopes = chooseScopes(options, state);
  const roundNumber = state.currentRound ?? 1;
  const nodes = createRoundNodes({ repoRoot: REPO_ROOT, roundNumber, scopes });
  const round = state.currentRound === null ? null : state.rounds[String(state.currentRound)];

  console.log(
    round
      ? `Loop graph status: round ${round.number} (${round.outcome ?? 'IN PROGRESS'})`
      : 'Loop graph status: no persisted round',
  );
  console.log(`Consecutive zero-finding rounds: ${state.consecutiveZeroRounds}`);
  printDag({
    nodes,
    statuses: round?.nodes ?? {},
    heading: `Scopes: ${scopes.join(', ')}`,
  });
}

function dryRunCommand(options) {
  const scopes = options.scopes ?? [...DEFAULT_SCOPES];
  const nodes = createRoundNodes({ repoRoot: REPO_ROOT, roundNumber: 1, scopes });
  console.log('DRY RUN — no state, directories, or child processes were created.');
  console.log(`Concurrency cap: ${options.concurrency}`);
  printDag({ nodes, heading: `Scopes: ${scopes.join(', ')}` });
}

async function runRoundCommand(options, statePath) {
  const state = await readState(statePath);
  const existing = state.rounds[String(options.round)];
  const scopes = options.scopes ?? existing?.scopes ?? [...DEFAULT_SCOPES];
  const result = await runOneRound({
    state,
    statePath,
    roundNumber: options.round,
    scopes,
    concurrency: options.concurrency,
  });
  console.log(
    `Round ${result.round.number}: ${result.round.outcome}; ` +
      `confirmed=${result.round.confirmedFindings ?? 'unknown'}; ` +
      `zero-streak=${result.round.counterAfterRound}`,
  );
  if (result.interruptedBy) process.exitCode = result.interruptedBy === 'SIGINT' ? 130 : 143;
  else if (result.round.outcome === 'INDETERMINATE') process.exitCode = 1;
}

async function resumeCommand(options, statePath) {
  const state = await readState(statePath);
  if (state.currentRound === null) {
    throw new Error(`No current round exists in ${statePath}`);
  }
  const round = state.rounds[String(state.currentRound)];
  if (options.scopes && JSON.stringify(options.scopes) !== JSON.stringify(round.scopes)) {
    throw new Error('--resume cannot change the persisted round scopes');
  }
  const result = await runOneRound({
    state,
    statePath,
    roundNumber: round.number,
    scopes: round.scopes,
    concurrency: options.concurrency,
  });
  console.log(
    `Round ${result.round.number}: ${result.round.outcome}; ` +
      `confirmed=${result.round.confirmedFindings ?? 'unknown'}; ` +
      `zero-streak=${result.round.counterAfterRound}`,
  );
  if (result.interruptedBy) process.exitCode = result.interruptedBy === 'SIGINT' ? 130 : 143;
  else if (result.round.outcome === 'INDETERMINATE') process.exitCode = 1;
}

const MASTERPIECE_DECISION = 'scripts/masterpiece/convergence_decision.py';
const MASTERPIECE_STATE = 'scripts/masterpiece/state.json';

function runConvergenceDecision(repoRoot) {
  return new Promise((resolve, reject) => {
    execFile(
      'python3',
      ['-B', MASTERPIECE_DECISION, '--state', MASTERPIECE_STATE, '--root', '.'],
      { cwd: repoRoot, maxBuffer: 1024 * 1024 },
      (error, stdout) => {
        // A non-COMPLETE decision exits 1 but still prints its JSON verdict.
        if (error && !stdout) reject(error);
        else resolve({ stdout, failed: Boolean(error) });
      },
    );
  });
}

// Returns { decision, reasons }. Anything but a parsed COMPLETE from a clean
// exit is NOT_COMPLETE, so a crash or unreadable output never converges.
export async function convergenceVerdict({ repoRoot = REPO_ROOT, run = runConvergenceDecision } = {}) {
  let outcome;
  try {
    outcome = await run(repoRoot);
  } catch (error) {
    return { decision: 'NOT_COMPLETE', reasons: [`convergence decision did not run: ${error.message}`] };
  }
  let parsed;
  try {
    parsed = JSON.parse(outcome.stdout);
  } catch {
    return { decision: 'NOT_COMPLETE', reasons: ['convergence decision output is not JSON'] };
  }
  const reasons = Array.isArray(parsed.reasons) ? parsed.reasons : [];
  if (parsed.decision === 'COMPLETE' && !outcome.failed) return { decision: 'COMPLETE', reasons };
  return { decision: parsed.decision === 'COMPLETE' ? 'NOT_COMPLETE' : String(parsed.decision), reasons };
}

export function reportConvergence(verdict) {
  console.log(`Convergence decision: ${verdict.decision}`);
  for (const reason of verdict.reasons) console.log(`  - ${reason}`);
  if (verdict.decision === 'COMPLETE') {
    console.log('Converged: INV-VERIFY-053 decision is COMPLETE. Zero-finding rounds were not used.');
    return true;
  }
  console.log(
    'Not converged. Zero-finding rounds never converge a module (INV-VERIFY-053); ' +
      'use --round for detection only.',
  );
  process.exitCode = 1;
  return false;
}

async function untilCleanCommand() {
  reportConvergence(await convergenceVerdict({ repoRoot: REPO_ROOT }));
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.mode === 'help') {
    console.log(usage());
    return;
  }
  const statePath = defaultStatePath(REPO_ROOT);
  if (options.mode === 'dry-run') return dryRunCommand(options);
  if (options.mode === 'status') return statusCommand(options, statePath);
  const lock = await acquireRunLock(REPO_ROOT);
  try {
    if (options.mode === 'round') return await runRoundCommand(options, statePath);
    if (options.mode === 'resume') return await resumeCommand(options, statePath);
    if (options.mode === 'until-clean') return await untilCleanCommand(options, statePath);
  } finally {
    await lock.release();
  }
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((error) => {
    console.error(`loop-graph: ${error.message}`);
    process.exitCode = 1;
  });
}
