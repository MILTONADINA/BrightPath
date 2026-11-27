import {
  ISOLATION_ACTORS,
  ISOLATION_PATH_CLASSES,
  detectLeak,
  matrixPassed,
  runIsolationMatrix,
} from './isolation-path-matrix.helper';
import {
  FIXTURE,
  VICTIM,
  inMemoryProbes,
} from './isolation-matrix-fixture.helper';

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
    expect(report.missingPathClasses).toEqual([
      'EVENT',
      'JOB',
      'PROVIDER',
      'OFFLINE',
      'EXPORT',
    ]);
    expect(matrixPassed(report)).toBe(false);
  });

  it('FR-007: a path that ignores the school predicate leaks at baseline and fails the matrix', async () => {
    const leaky = inMemoryProbes(ISOLATION_PATH_CLASSES, (actor) =>
      actor === 'SIBLING_SCHOOL' ? [VICTIM] : [],
    );
    const report = await runIsolationMatrix(leaky, FIXTURE);
    expect(report.baselineLeaks.map((c) => c.actor)).toContain(
      'SIBLING_SCHOOL',
    );
    expect(matrixPassed(report)).toBe(false);
  });

  it('FR-007: a probe that cannot observe a removed predicate is reported as an undetected mutation', async () => {
    const blind = inMemoryProbes(ISOLATION_PATH_CLASSES, () => []);
    const report = await runIsolationMatrix(blind, FIXTURE);
    expect(report.undetectedMutations).toHaveLength(
      ISOLATION_PATH_CLASSES.length * 2,
    );
    expect(matrixPassed(report)).toBe(false);
  });

  it('BP-BLUEPRINT-0083-001 mutates one scope predicate on each of the file, event, job, provider, offline and export paths and detects payload and existence leaks for both actors', async () => {
    // The six classes are exactly the spec's set: a GET-shaped read is one
    // class, not the whole matrix.
    expect([...ISOLATION_PATH_CLASSES]).toEqual([
      'FILE',
      'EVENT',
      'JOB',
      'PROVIDER',
      'OFFLINE',
      'EXPORT',
    ]);
    const report = await runIsolationMatrix(inMemoryProbes(), FIXTURE);
    expect(report.missingPathClasses).toEqual([]);
    expect(matrixPassed(report)).toBe(true);
    // The detector itself separates the two leak kinds: a payload marker with
    // no id is a payload leak only, and a bare 403 is an existence leak only.
    expect(
      detectLeak(
        { status: 200, body: `x ${FIXTURE.payloadMarkers[0]} y` },
        FIXTURE,
      ),
    ).toEqual({ payloadLeak: true, existenceLeak: false });
    expect(detectLeak({ status: 403, body: {} }, FIXTURE)).toEqual({
      payloadLeak: false,
      existenceLeak: true,
    });
    // Every class x actor cell has its load-bearing mutation exercised and the
    // leak detected — payload or existence, never a silent pass.
    for (const pathClass of ISOLATION_PATH_CLASSES) {
      for (const actor of ISOLATION_ACTORS) {
        const mutated = report.cells.filter(
          (cell) =>
            cell.pathClass === pathClass &&
            cell.actor === actor &&
            cell.mutated !== null,
        );
        expect(mutated).toHaveLength(1);
        expect(
          mutated[0].verdict.payloadLeak || mutated[0].verdict.existenceLeak,
        ).toBe(true);
      }
    }
  });

  it('FR-007: existence leaks are detected without payload — id echo, 403 vs 404, non-zero total', () => {
    expect(
      detectLeak({ status: 200, body: { id: VICTIM.id } }, FIXTURE),
    ).toEqual({
      payloadLeak: false,
      existenceLeak: true,
    });
    expect(detectLeak({ status: 403, body: {} }, FIXTURE).existenceLeak).toBe(
      true,
    );
    expect(
      detectLeak({ status: 200, body: {}, total: 1 }, FIXTURE).existenceLeak,
    ).toBe(true);
    expect(detectLeak({ status: 404, body: {} }, FIXTURE)).toEqual({
      payloadLeak: false,
      existenceLeak: false,
    });
  });
});
