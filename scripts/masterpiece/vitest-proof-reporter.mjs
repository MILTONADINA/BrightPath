// Canonical projection of public Vitest lifecycle/entity facts. Admission is
// performed independently by the proof consumer, never by a reporter verdict.
const absent = value => value === undefined ? null : value;

function jsonSafe(value, seen = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!value || typeof value !== 'object' || seen.has(value) || seen.size >= 64) {
    throw new TypeError('Native fact cannot be represented losslessly in JSON');
  }
  if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new TypeError('Unsupported native object prototype');
  }
  const next = new Set(seen).add(value);
  if (Array.isArray(value)) return Array.from(value, item => jsonSafe(item, next));
  const copy = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== 'string' || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
      throw new TypeError('Unsupported native property cannot be dropped or invoked');
    }
    copy[key] = jsonSafe(descriptor.value, next);
  }
  return copy;
}

function array(value, label) {
  if (!Array.isArray(value)) throw new TypeError(`${label} must be an array`);
  return value;
}

function errorRecord(error, seen = new Set()) {
  if (!error || typeof error !== 'object' || seen.has(error) || seen.size >= 16) {
    throw new TypeError('Invalid, cyclic or over-depth native error');
  }
  const next = new Set(seen).add(error);
  return {
    name: absent(error.name), message: absent(error.message), stack: absent(error.stack),
    stacks: error.stacks === undefined ? null : array(error.stacks, 'error stacks').map(frame => ({
      file: absent(frame.file), line: absent(frame.line), column: absent(frame.column), method: absent(frame.method),
    })),
    cause: error.cause === undefined ? null : errorRecord(error.cause, next),
  };
}

function errors(value, state) {
  if (value === undefined && ['passed', 'skipped', 'pending'].includes(state)) return [];
  return array(value, 'native errors').map(error => errorRecord(error));
}

function options(value) {
  if (!value || typeof value !== 'object') throw new TypeError('Missing native options');
  return { mode: absent(value.mode), fails: absent(value.fails), retry: absent(value.retry), repeats: absent(value.repeats) };
}

function location(value) {
  return value === undefined ? null : { line: absent(value.line), column: absent(value.column) };
}

function ancestry(test) {
  const names = [];
  const seen = new Set([test.id]);
  let parent = test.parent;
  while (parent?.type !== 'module') {
    if (!parent || parent.type !== 'suite' || seen.has(parent.id) || seen.size >= 256) {
      throw new TypeError('Malformed native test ancestry');
    }
    seen.add(parent.id);
    names.unshift(parent.name);
    parent = parent.parent;
  }
  if (parent !== test.module) throw new TypeError('Test ancestry ends at another module');
  return names;
}

export default class BrightPathVitestProofReporter {
  #write = process.stdout.write.bind(process.stdout);
  #starts = 0;
  #ends = 0;
  #timeout = false;
  #protocolErrors = [];
  #logs = [];
  #modules = new Map();
  #tests = new Map();
  #testModules = new Map();

  #emit(value) {
    this.#write(`${JSON.stringify(jsonSafe(value))}\n`);
  }

  #invalid(reason) {
    this.#protocolErrors.push(reason);
    if (this.#ends > 0) this.#emit({ reporter: 'brightpath-vitest-proof', invalidation: reason });
  }

  #event(map, entity, first, second, field) {
    if (this.#starts !== 1 || this.#ends !== 0) this.#invalid('ENTITY_EVENT_OUTSIDE_ACTIVE_RUN');
    if (typeof entity?.id !== 'string' || !entity.id) throw new TypeError('Missing native entity ID');
    const counts = map.get(entity.id) ?? { [first]: 0, [second]: 0 };
    counts[field] += 1;
    if (counts[first] !== 1 || counts[second] > 1) this.#invalid('DUPLICATE_OR_OUT_OF_ORDER_ENTITY_EVENT');
    map.set(entity.id, counts);
  }

  onTestRunStart() {
    this.#starts += 1;
    if (this.#starts !== 1 || this.#ends !== 0) this.#invalid('DUPLICATE_OR_LATE_RUN_START');
  }

  onTestModuleStart(module) { this.#event(this.#modules, module, 'startCount', 'endCount', 'startCount'); }
  onTestModuleEnd(module) { this.#event(this.#modules, module, 'startCount', 'endCount', 'endCount'); }

  #testEvent(test, field) {
    const moduleId = test?.module?.id;
    const module = this.#modules.get(moduleId);
    if (!module || module.startCount !== 1 || module.endCount !== 0) this.#invalid('TEST_EVENT_OUTSIDE_ACTIVE_MODULE');
    if (this.#testModules.has(test?.id) && this.#testModules.get(test.id) !== moduleId) this.#invalid('TEST_MODULE_CHANGED');
    this.#testModules.set(test?.id, moduleId);
    this.#event(this.#tests, test, 'readyCount', 'resultCount', field);
  }

  onTestCaseReady(test) { this.#testEvent(test, 'readyCount'); }
  onTestCaseResult(test) { this.#testEvent(test, 'resultCount'); }

  #auxiliaryEvent() {
    if (this.#starts !== 1 || this.#ends !== 0) this.#invalid('AUXILIARY_EVENT_OUTSIDE_ACTIVE_RUN');
  }

  onTestModuleQueued() { this.#auxiliaryEvent(); }
  onTestModuleCollected() { this.#auxiliaryEvent(); }
  onTestSuiteReady() { this.#auxiliaryEvent(); }
  onTestSuiteResult() { this.#auxiliaryEvent(); }
  onHookStart() { this.#auxiliaryEvent(); }
  onHookEnd() { this.#auxiliaryEvent(); }
  onTestCaseAnnotate() { this.#auxiliaryEvent(); }
  onTestCaseArtifactRecord() { this.#auxiliaryEvent(); }

  onProcessTimeout() {
    this.#timeout = true;
    if (this.#ends > 0) this.#invalid('TIMEOUT_AFTER_REPORT');
  }

  onUserConsoleLog(log) {
    if (this.#ends > 0) this.#invalid('CONSOLE_EVENT_AFTER_REPORT');
    if (this.#logs.length >= 10000) throw new RangeError('Proof console inventory exceeds bound');
    this.#logs.push({ type: absent(log.type), content: absent(log.content), taskId: absent(log.taskId), time: absent(log.time), origin: absent(log.origin) });
  }

  onTestRunEnd(modules, unhandledErrors, reason) {
    if (this.#starts !== 1 || this.#ends !== 0) this.#invalid('MISSING_START_OR_DUPLICATE_RUN_END');
    this.#ends += 1;
    const moduleRows = array(modules, 'native modules').map(module => ({
      id: module.id, file: module.moduleId, projectName: module.project.name,
      state: module.state(), errors: array(module.errors(), 'module errors').map(error => errorRecord(error)),
      lifecycle: this.#modules.get(module.id) ?? { startCount: 0, endCount: 0 },
      suites: [...module.children.allSuites()].map(suite => ({
        id: suite.id, parentId: suite.parent.id, name: suite.name, fullName: suite.fullName,
        location: location(suite.location), state: suite.state(),
        errors: array(suite.errors(), 'suite errors').map(error => errorRecord(error)), options: options(suite.options),
      })),
      tests: [...module.children.allTests()].map(test => {
        const result = test.result();
        const diagnostic = test.diagnostic();
        return {
          id: test.id, parentId: test.parent.id, name: test.name, ancestry: ancestry(test), fullName: test.fullName,
          location: location(test.location), state: result.state, errors: errors(result.errors, result.state),
          options: options(test.options),
          diagnostic: diagnostic === undefined ? null : {
            startTime: absent(diagnostic.startTime), retryCount: absent(diagnostic.retryCount),
            repeatCount: absent(diagnostic.repeatCount), flaky: absent(diagnostic.flaky),
          },
          lifecycle: this.#tests.get(test.id) ?? { readyCount: 0, resultCount: 0 },
        };
      }),
    }));
    // Events referring to omitted entities cannot disappear from the report.
    const moduleIds = new Set(moduleRows.map(module => module.id));
    const testIds = new Set(moduleRows.flatMap(module => module.tests.map(test => test.id)));
    if ([...this.#modules.keys()].some(id => !moduleIds.has(id)) || [...this.#tests.keys()].some(id => !testIds.has(id))) {
      this.#invalid('LIFECYCLE_ENTITY_MISSING_FROM_INVENTORY');
    }
    if (moduleRows.some(module => module.tests.some(test => this.#testModules.has(test.id) && this.#testModules.get(test.id) !== module.id))) {
      this.#invalid('TEST_INVENTORY_MODULE_DIFFERS_FROM_CALLBACK');
    }
    this.#emit({
      schemaVersion: 1, reporter: 'brightpath-vitest-proof', reporterVersion: 1, framework: 'vitest',
      run: {
        startCount: this.#starts, endCount: this.#ends, reason: absent(reason), timeoutObserved: this.#timeout,
        unhandledErrors: array(unhandledErrors, 'unhandled errors').map(error => errorRecord(error)),
        protocolErrors: this.#protocolErrors, consoleLogs: this.#logs,
      },
      modules: moduleRows,
    });
  }
}
