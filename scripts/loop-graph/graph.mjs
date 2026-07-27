const TERMINAL_STATUSES = new Set(['SUCCEEDED', 'FAILED', 'SKIPPED']);

export const DEFAULT_TIMEOUT_MS = 45 * 60 * 1000;

function assertPositiveInteger(value, label) {
  if (!Number.isInteger(value) || value < 1) {
    throw new TypeError(`${label} must be a positive integer`);
  }
}

function clone(value) {
  return structuredClone(value);
}

function isoNow(now) {
  const value = now();
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function validateGraph(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new TypeError('Graph must contain at least one node');
  }

  const byId = new Map();
  for (const node of nodes) {
    if (!node || typeof node.id !== 'string' || node.id.length === 0) {
      throw new TypeError('Every graph node must have a non-empty string id');
    }
    if (byId.has(node.id)) {
      throw new Error(`Duplicate graph node id: ${node.id}`);
    }
    if (node.deps !== undefined && !Array.isArray(node.deps)) {
      throw new TypeError(`Node ${node.id} deps must be an array`);
    }
    byId.set(node.id, { ...node, deps: [...(node.deps ?? [])] });
  }

  const dependents = new Map(nodes.map((node) => [node.id, []]));
  const indegree = new Map(nodes.map((node) => [node.id, 0]));

  for (const node of byId.values()) {
    const seen = new Set();
    for (const dependencyId of node.deps) {
      if (!byId.has(dependencyId)) {
        throw new Error(`Node ${node.id} depends on missing node ${dependencyId}`);
      }
      if (seen.has(dependencyId)) {
        throw new Error(`Node ${node.id} lists dependency ${dependencyId} more than once`);
      }
      seen.add(dependencyId);
      dependents.get(dependencyId).push(node.id);
      indegree.set(node.id, indegree.get(node.id) + 1);
    }
  }

  const ready = nodes
    .map((node) => node.id)
    .filter((id) => indegree.get(id) === 0)
    .sort();
  const order = [];

  while (ready.length > 0) {
    const id = ready.shift();
    order.push(id);
    for (const dependentId of dependents.get(id).toSorted()) {
      const remaining = indegree.get(dependentId) - 1;
      indegree.set(dependentId, remaining);
      if (remaining === 0) {
        ready.push(dependentId);
        ready.sort();
      }
    }
  }

  if (order.length !== nodes.length) {
    const cyclicIds = nodes
      .map((node) => node.id)
      .filter((id) => indegree.get(id) > 0)
      .sort();
    throw new Error(`Graph contains a dependency cycle involving: ${cyclicIds.join(', ')}`);
  }

  return { byId, dependents, order };
}

export function topologicalOrder(nodes) {
  return validateGraph(nodes).order;
}

export function graphFanOut(nodes) {
  const { dependents, order } = validateGraph(nodes);
  return order.map((id) => ({ id, dependents: [...dependents.get(id)].sort() }));
}

function normalizeNodeState(existing = {}) {
  if (existing.status === 'SUCCEEDED') {
    return clone(existing);
  }
  return {
    ...clone(existing),
    status: 'PENDING',
    startedAt: null,
    endedAt: null,
    exitCode: null,
    signal: null,
    timedOut: false,
    error: null,
    skipReason: null,
    attempts: Array.isArray(existing.attempts) ? clone(existing.attempts) : [],
  };
}

function normalizeResult(result) {
  if (!result || typeof result !== 'object') {
    return {
      exitCode: null,
      signal: null,
      error: 'Executor completion returned no result',
    };
  }
  return {
    exitCode: Number.isInteger(result.exitCode) ? result.exitCode : null,
    signal: result.signal ?? null,
    error: result.error
      ? result.error instanceof Error
        ? result.error.message
        : String(result.error)
      : null,
  };
}

function normalizedCompletion(handle, onResult = () => {}) {
  if (!handle || typeof handle !== 'object' || !handle.completion) {
    const result = {
      exitCode: null,
      signal: null,
      error: 'Executor did not return an execution handle',
    };
    onResult(result);
    return Promise.resolve({ type: 'completion', result });
  }
  return Promise.resolve(handle.completion).then(
    (value) => {
      const result = normalizeResult(value);
      onResult(result);
      return { type: 'completion', result };
    },
    (error) => {
      const result = {
        exitCode: null,
        signal: null,
        error: error instanceof Error ? error.message : String(error),
      };
      onResult(result);
      return { type: 'completion', result };
    },
  );
}

async function settleExecution({
  handlePromise,
  onHandle,
  onControl,
  timeoutMs,
  timeoutKillGraceMs,
  abortSignal,
  setTimer,
  clearTimer,
}) {
  const handleOutcome = Promise.resolve(handlePromise).then(
    (handle) => ({ type: 'handle', handle }),
    (error) => ({
      type: 'executor-error',
      error: error instanceof Error ? error.message : String(error),
    }),
  );

  let timeoutId;
  let abortListener;
  const control = new Promise((resolve) => {
    timeoutId = setTimer(() => resolve({ type: 'timeout' }), timeoutMs);
    if (abortSignal) {
      if (abortSignal.aborted) {
        resolve({ type: 'abort' });
      } else {
        abortListener = () => resolve({ type: 'abort' });
        abortSignal.addEventListener('abort', abortListener, { once: true });
      }
    }
  });

  const stopControl = () => {
    clearTimer(timeoutId);
    if (abortListener) abortSignal.removeEventListener('abort', abortListener);
  };

  const first = await Promise.race([handleOutcome, control]);
  if (first.type === 'executor-error') {
    stopControl();
    return {
      exitCode: null,
      signal: null,
      timedOut: false,
      aborted: false,
      error: first.error,
    };
  }
  if (first.type === 'handle' && (!first.handle || typeof first.handle !== 'object')) {
    stopControl();
    const invalid = await normalizedCompletion(first.handle);
    return {
      ...invalid.result,
      timedOut: false,
      aborted: false,
    };
  }

  let handle = first.type === 'handle' ? first.handle : null;
  let completion = null;
  let observedResult = null;
  if (handle) {
    const registration = Promise.resolve()
      .then(() => onHandle(handle))
      .then(
        () => ({ type: 'registered' }),
        (error) => ({
          type: 'registration-error',
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    const registered = await Promise.race([registration, control]);
    if (registered.type === 'timeout' || registered.type === 'abort') {
      stopControl();
      return terminateExecution({
        controlResult: registered,
        handle,
        handleOutcome,
        completion: normalizedCompletion(handle, (result) => {
          observedResult = result;
        }),
        getObservedResult: () => observedResult,
        timeoutMs,
        timeoutKillGraceMs,
        setTimer,
        clearTimer,
        onControl,
      });
    }
    if (registered.type === 'registration-error') {
      stopControl();
      const terminated = await terminateExecution({
        controlResult: { type: 'abort' },
        handle,
        handleOutcome,
        completion: normalizedCompletion(handle, (result) => {
          observedResult = result;
        }),
        getObservedResult: () => observedResult,
        timeoutMs,
        timeoutKillGraceMs,
        setTimer,
        clearTimer,
        onControl,
      });
      return {
        ...terminated,
        aborted: false,
        error: `Could not persist execution handle: ${registered.error}; ${terminated.error}`,
      };
    }

    completion = normalizedCompletion(handle, (result) => {
      observedResult = result;
    });
    const second = await Promise.race([completion, control]);
    if (second.type === 'completion') {
      stopControl();
      return { ...second.result, timedOut: false, aborted: false };
    }
    stopControl();
    return terminateExecution({
      controlResult: second,
      handle,
      handleOutcome,
      completion,
      getObservedResult: () => observedResult,
      timeoutMs,
      timeoutKillGraceMs,
      setTimer,
      clearTimer,
      onControl,
    });
  }

  stopControl();
  return terminateExecution({
    controlResult: first,
    handle,
    handleOutcome,
    completion,
    getObservedResult: () => observedResult,
    timeoutMs,
    timeoutKillGraceMs,
    setTimer,
    clearTimer,
    onControl,
    onLateHandle: onHandle,
  });
}

async function terminateExecution({
  controlResult,
  handle,
  handleOutcome,
  completion,
  getObservedResult,
  timeoutMs,
  timeoutKillGraceMs,
  setTimer,
  clearTimer,
  onControl,
  onLateHandle,
}) {
  const timedOut = controlResult.type === 'timeout';
  const reason = timedOut ? 'timeout' : 'abort';
  let killError = null;
  let killFinished = false;
  let lateObservedResult = null;
  try {
    onControl?.(controlResult);
  } catch {
    // Cancellation notification is best effort; group cleanup remains primary.
  }

  // Start the grace deadline before waiting for either a late executor handle
  // or killGroup(). Neither a stuck executor factory nor a broken kill hook is
  // allowed to wedge the graph.
  let graceId;
  const grace = new Promise((resolve) => {
    graceId = setTimer(() => resolve({ type: 'grace-expired' }), timeoutKillGraceMs);
  });

  const cleanup = (async () => {
    if (!handle) {
      const late = await handleOutcome;
      if (late.type === 'executor-error') {
        return {
          type: 'cleaned',
          result: { exitCode: null, signal: null, error: late.error },
        };
      }
      handle = late.handle;
      completion = normalizedCompletion(handle, (result) => {
        lateObservedResult = result;
      });
      if (!handle || typeof handle !== 'object') {
        killError = 'Executor returned an invalid execution handle after timeout';
        const settled = await completion;
        return { type: 'cleaned', result: settled.result };
      }
      if (onLateHandle) {
        try {
          await onLateHandle(handle);
        } catch (error) {
          killError = `Could not persist late execution handle: ${
            error instanceof Error ? error.message : String(error)
          }`;
        }
      }
    }

    if (typeof handle.killGroup !== 'function') {
      killError = 'Execution handle has no killGroup function';
    } else {
      try {
        await handle.killGroup(reason);
        killFinished = true;
      } catch (error) {
        killError = error instanceof Error ? error.message : String(error);
      }
    }
    const settled = await completion;
    return { type: 'cleaned', result: settled.result };
  })();

  const afterKill = await Promise.race([cleanup, grace]);
  clearTimer(graceId);

  const result =
    afterKill.type === 'cleaned'
      ? afterKill.result
      : getObservedResult() ??
        lateObservedResult ?? {
          exitCode: null,
          signal: null,
          error: 'Executor or process group did not settle during kill grace',
        };
  const reasonText = timedOut ? `Timed out after ${timeoutMs}ms` : 'Graph execution aborted';
  return {
    ...result,
    timedOut,
    aborted: !timedOut,
    cleanupIncomplete: !killFinished,
    error: [
      reasonText,
      killError,
      afterKill.type === 'grace-expired' ? 'Kill grace expired' : null,
      result.error,
    ]
      .filter(Boolean)
      .join('; '),
  };
}

function isSuccessful(result) {
  return (
    result.exitCode === 0 &&
    result.signal === null &&
    result.error === null &&
    !result.timedOut &&
    !result.aborted &&
    !result.cleanupIncomplete
  );
}

export async function runGraph({
  nodes,
  executor,
  concurrency = 5,
  initialNodeStates = {},
  onTransition = async () => {},
  defaultTimeoutMs = DEFAULT_TIMEOUT_MS,
  timeoutKillGraceMs = 10_000,
  abortSignal,
  now = () => new Date(),
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  assertPositiveInteger(concurrency, 'concurrency');
  assertPositiveInteger(defaultTimeoutMs, 'defaultTimeoutMs');
  assertPositiveInteger(timeoutKillGraceMs, 'timeoutKillGraceMs');
  if (typeof executor !== 'function') {
    throw new TypeError('executor must be a function');
  }

  // Validation, including cycle detection, happens before state transitions or
  // executor calls so an invalid graph fails loudly without partial execution.
  const { byId, order } = validateGraph(nodes);
  const states = Object.fromEntries(
    order.map((id) => [id, normalizeNodeState(initialNodeStates[id])]),
  );
  const active = new Map();
  const heldExclusiveGroups = new Set();
  const blockedExclusiveGroups = new Set();
  let transitionTail = Promise.resolve();

  const transition = async (id, patch) => {
    states[id] = { ...states[id], ...clone(patch) };
    const snapshot = clone(states[id]);
    transitionTail = transitionTail.then(() => onTransition(id, snapshot));
    await transitionTail;
  };

  const executeNode = async (node) => {
    const startedAt = isoNow(now);
    await transition(node.id, {
      status: 'RUNNING',
      startedAt,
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

    const maxAttempts = (node.retries ?? 0) + 1;
    const attemptBase = states[node.id].attempts.length;
    let finalResult = null;

    for (let localAttempt = 1; localAttempt <= maxAttempts; localAttempt += 1) {
      const attempt = attemptBase + localAttempt;
      const attemptStartedAt = isoNow(now);
      const attemptController = new AbortController();
      const handlePromise = Promise.resolve().then(() =>
        executor(node, {
          attempt,
          states,
          abortSignal: attemptController.signal,
          graphAbortSignal: abortSignal,
        }),
      );

      const result = await settleExecution({
        handlePromise,
        onHandle: (handle) =>
          transition(node.id, {
            processGroupId:
              Number.isInteger(handle.processGroupId) && handle.processGroupId > 0
                ? handle.processGroupId
                : Number.isInteger(handle.pid) && handle.pid > 0
                  ? handle.pid
                  : null,
            hostBootMarker: handle.hostBootMarker ?? null,
          }),
        onControl: () => attemptController.abort(),
        timeoutMs: node.timeoutMs ?? defaultTimeoutMs,
        timeoutKillGraceMs,
        abortSignal,
        setTimer,
        clearTimer,
      });
      const attemptEndedAt = isoNow(now);
      const attemptRecord = {
        attempt,
        startedAt: attemptStartedAt,
        endedAt: attemptEndedAt,
        exitCode: result.exitCode,
        signal: result.signal,
        timedOut: result.timedOut,
        aborted: result.aborted,
        cleanupIncomplete: result.cleanupIncomplete ?? false,
        error: result.error,
        processGroupId: states[node.id].processGroupId ?? null,
        hostBootMarker: states[node.id].hostBootMarker ?? null,
      };
      const retainedProcessGroupId = states[node.id].processGroupId ?? null;
      const retainedHostBootMarker = states[node.id].hostBootMarker ?? null;
      const attempts = [...states[node.id].attempts, attemptRecord];
      await transition(node.id, {
        attempts,
        exitCode: result.exitCode,
        signal: result.signal,
        timedOut: result.timedOut,
        error: result.error,
        processGroupId: result.cleanupIncomplete ? retainedProcessGroupId : null,
        hostBootMarker: result.cleanupIncomplete ? retainedHostBootMarker : null,
        cleanupIncomplete: result.cleanupIncomplete ?? false,
      });
      finalResult = result;

      if (isSuccessful(result) || result.aborted || result.cleanupIncomplete) break;
    }

    const succeeded = isSuccessful(finalResult);
    if (finalResult?.cleanupIncomplete && node.exclusiveGroup) {
      blockedExclusiveGroups.add(node.exclusiveGroup);
    }
    await transition(node.id, {
      status: succeeded ? 'SUCCEEDED' : 'FAILED',
      endedAt: isoNow(now),
      exitCode: finalResult?.exitCode ?? null,
      signal: finalResult?.signal ?? null,
      timedOut: finalResult?.timedOut ?? false,
      error: finalResult?.error ?? 'Node failed without an execution result',
    });
  };

  while (true) {
    if (abortSignal?.aborted) {
      for (const id of order) {
        if (states[id].status === 'PENDING') {
          await transition(id, {
            status: 'SKIPPED',
            endedAt: isoNow(now),
            skipReason: 'Graph execution aborted',
          });
        }
      }
    } else {
      let propagated;
      do {
        propagated = false;
        for (const id of order) {
          if (states[id].status !== 'PENDING') continue;
          const failedDependency = byId
            .get(id)
            .deps.find((dependencyId) =>
              ['FAILED', 'SKIPPED'].includes(states[dependencyId].status),
            );
          if (failedDependency) {
            await transition(id, {
              status: 'SKIPPED',
              endedAt: isoNow(now),
              skipReason: `Dependency ${failedDependency} did not succeed`,
            });
            propagated = true;
          }
        }
      } while (propagated);

      for (const id of order) {
        if (active.size >= concurrency) break;
        if (states[id].status !== 'PENDING') continue;
        const node = byId.get(id);
        if (!node.deps.every((dependencyId) => states[dependencyId].status === 'SUCCEEDED')) {
          continue;
        }
        if (node.exclusiveGroup && heldExclusiveGroups.has(node.exclusiveGroup)) {
          continue;
        }
        if (node.exclusiveGroup && blockedExclusiveGroups.has(node.exclusiveGroup)) {
          await transition(id, {
            status: 'SKIPPED',
            endedAt: isoNow(now),
            skipReason:
              `Exclusive group ${node.exclusiveGroup} is blocked after incomplete process cleanup`,
          });
          continue;
        }

        if (node.exclusiveGroup) heldExclusiveGroups.add(node.exclusiveGroup);
        const task = executeNode(node).finally(() => {
          active.delete(id);
          if (node.exclusiveGroup) heldExclusiveGroups.delete(node.exclusiveGroup);
        });
        active.set(id, task);
      }
    }

    const allTerminal = order.every((id) => TERMINAL_STATUSES.has(states[id].status));
    if (allTerminal) {
      await Promise.all(active.values());
      await transitionTail;
      return clone(states);
    }

    if (active.size === 0) {
      const pending = order.filter((id) => states[id].status === 'PENDING');
      throw new Error(`Graph scheduler stalled with pending nodes: ${pending.join(', ')}`);
    }

    await Promise.race(active.values());
  }
}
