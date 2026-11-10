import {
  ISOLATION_PATH_CLASSES,
  detectLeak,
  matrixPassed,
  runIsolationMatrix,
} from './isolation-path-matrix.helper';
import { FIXTURE, VICTIM, inMemoryProbes } from './isolation-matrix-fixture.helper';

describe('FR-007 isolation matrix: one mutated predicate per path, payload and existence leaks detected', () => {
  it('FR-007: all six path classes x two actors pass with predicates intact and every mutation is caught', async () => {
    const report = await runIsolationMatrix(inMemoryProbes(), FIXTURE);
    expect(report.missingPathClasses).toEqual([]);
    expect(report.baselineLeaks).toEqual([]);
    expect(report.undetectedMutations).toEqual([]);
    expect(matrixPassed(report)).toBe(true);
    // 6 classes x 2 actors x (baseline + the one load-bearing mutation)
    expect(report.cells).toHaveLength(ISOLATION_PATH_CLASSES.length * 2 * 2);
  });

  it('FR-007: GET-only coverage is insufficient — a missing path class fails the matrix', async () => {
    const report = await runIsolationMatrix(inMemoryProbes(['FILE']), FIXTURE);
    expect(report.missingPathClasses).toEqual(['EVENT', 'JOB', 'PROVIDER', 'OFFLINE', 'EXPORT']);
    expect(matrixPassed(report)).toBe(false);
  });

  it('FR-007: a path that ignores the school predicate leaks at baseline and fails the matrix', async () => {
    const leaky = inMemoryProbes(ISOLATION_PATH_CLASSES, (actor) =>
      actor === 'SIBLING_SCHOOL' ? [VICTIM] : [],
    );
    const report = await runIsolationMatrix(leaky, FIXTURE);
    expect(report.baselineLeaks.map((c) => c.actor)).toContain('SIBLING_SCHOOL');
    expect(matrixPassed(report)).toBe(false);
  });

  it('FR-007: a probe that cannot observe a removed predicate is reported as an undetected mutation', async () => {
    const blind = inMemoryProbes(ISOLATION_PATH_CLASSES, () => []);
    const report = await runIsolationMatrix(blind, FIXTURE);
    expect(report.undetectedMutations).toHaveLength(ISOLATION_PATH_CLASSES.length * 2);
    expect(matrixPassed(report)).toBe(false);
  });

  it('FR-007: existence leaks are detected without payload — id echo, 403 vs 404, non-zero total', () => {
    expect(detectLeak({ status: 200, body: { id: VICTIM.id } }, FIXTURE)).toEqual({
      payloadLeak: false,
      existenceLeak: true,
    });
    expect(detectLeak({ status: 403, body: {} }, FIXTURE).existenceLeak).toBe(true);
    expect(detectLeak({ status: 200, body: {}, total: 1 }, FIXTURE).existenceLeak).toBe(true);
    expect(detectLeak({ status: 404, body: {} }, FIXTURE)).toEqual({
      payloadLeak: false,
      existenceLeak: false,
    });
  });
});
