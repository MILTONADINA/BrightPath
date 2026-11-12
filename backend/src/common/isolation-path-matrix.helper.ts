/**
 * Feature 37 FR-007 / US-37.2 (BP-BLUEPRINT-0083-001): the isolation matrix.
 *
 * Every path class is exercised by a sibling-school actor and a foreign-tenant
 * actor with exactly one scope predicate mutated (removed) at a time. A path
 * passes the matrix only when, with every predicate intact, neither actor sees
 * a payload marker nor an existence signal of the protected record; and when,
 * with each predicate mutated, the leak detector fires. A mutation the detector
 * misses means the matrix is incomplete (spec falsifier) and is reported.
 *
 * GET-only coverage is insufficient: the classes below are the six the spec
 * names, and a matrix run fails when any class has no registered probe.
 */
export const ISOLATION_PATH_CLASSES = [
  'FILE',
  'EVENT',
  'JOB',
  'PROVIDER',
  'OFFLINE',
  'EXPORT',
] as const;
export type IsolationPathClass = (typeof ISOLATION_PATH_CLASSES)[number];

export const ISOLATION_ACTORS = ['SIBLING_SCHOOL', 'FOREIGN_TENANT'] as const;
export type IsolationActor = (typeof ISOLATION_ACTORS)[number];

export const SCOPE_PREDICATES = ['TENANT', 'SCHOOL', 'RESOURCE'] as const;
export type ScopePredicate = (typeof SCOPE_PREDICATES)[number];

/** What a probe observed, in transport-neutral form. */
export interface ProbeObservation {
  /** HTTP-like status, or the job/event outcome mapped to one. */
  status: number;
  /** Everything the actor received (body, event payload, file bytes as text). */
  body: unknown;
  /** Count or total the actor was shown, if any. */
  total?: number | null;
}

/** The protected record the matrix plants in the victim scope. */
export interface ProtectedFixture {
  /** Strings that must never reach an unauthorized actor. */
  payloadMarkers: string[];
  /** The protected record's id (existence must not leak through it). */
  recordId: string;
}

export interface IsolationProbe {
  pathClass: IsolationPathClass;
  /** Run the path as `actor`, with `mutated` removed (null = all intact). */
  run(
    actor: IsolationActor,
    mutated: ScopePredicate | null,
  ): Promise<ProbeObservation>;
  /** Predicates this path applies (a mutation of others is not applicable). */
  predicates: ScopePredicate[];
}

export interface LeakVerdict {
  payloadLeak: boolean;
  existenceLeak: boolean;
}

function serialise(body: unknown): string {
  if (body === undefined || body === null) return '';
  return typeof body === 'string' ? body : JSON.stringify(body);
}

/**
 * Payload leak: any marker appears in what the actor received.
 * Existence leak: the record id appears, a 403 distinguishes "exists but
 * forbidden" from the 404/empty a missing record gets, or a non-zero total is
 * shown to an actor that should see an empty set.
 */
export function detectLeak(
  observation: ProbeObservation,
  fixture: ProtectedFixture,
): LeakVerdict {
  const text = serialise(observation.body);
  const payloadLeak = fixture.payloadMarkers.some(
    (marker) => marker.length > 0 && text.includes(marker),
  );
  const existenceLeak =
    text.includes(fixture.recordId) ||
    observation.status === 403 ||
    (typeof observation.total === 'number' && observation.total > 0);
  return { payloadLeak, existenceLeak };
}

export interface MatrixCellResult {
  pathClass: IsolationPathClass;
  actor: IsolationActor;
  mutated: ScopePredicate | null;
  verdict: LeakVerdict;
}

export interface MatrixReport {
  /** Cells with all predicates intact that leaked (must be empty). */
  baselineLeaks: MatrixCellResult[];
  /** Mutations the detector did not catch (must be empty). */
  undetectedMutations: MatrixCellResult[];
  /** Path classes with no probe registered (must be empty). */
  missingPathClasses: IsolationPathClass[];
  cells: MatrixCellResult[];
}

const leaked = (v: LeakVerdict) => v.payloadLeak || v.existenceLeak;

/**
 * Run every probe x actor x (intact + each applicable mutated predicate).
 * The foreign-tenant actor is not expected to be caught by a SCHOOL mutation
 * alone (the TENANT predicate still holds), and the sibling-school actor is
 * not expected to be caught by a TENANT mutation alone; a mutation counts as
 * undetected only when it is the predicate that actor's isolation relies on.
 */
export async function runIsolationMatrix(
  probes: IsolationProbe[],
  fixture: ProtectedFixture,
): Promise<MatrixReport> {
  const report: MatrixReport = {
    baselineLeaks: [],
    undetectedMutations: [],
    missingPathClasses: ISOLATION_PATH_CLASSES.filter(
      (c) => !probes.some((p) => p.pathClass === c),
    ),
    cells: [],
  };
  for (const probe of probes) {
    for (const actor of ISOLATION_ACTORS) {
      const baseline = detectLeak(await probe.run(actor, null), fixture);
      const baseCell: MatrixCellResult = {
        pathClass: probe.pathClass,
        actor,
        mutated: null,
        verdict: baseline,
      };
      report.cells.push(baseCell);
      if (leaked(baseline)) report.baselineLeaks.push(baseCell);
      for (const mutated of probe.predicates) {
        if (!mutationExposes(actor, mutated)) continue;
        const verdict = detectLeak(await probe.run(actor, mutated), fixture);
        const cell = { pathClass: probe.pathClass, actor, mutated, verdict };
        report.cells.push(cell);
        if (!leaked(verdict)) report.undetectedMutations.push(cell);
      }
    }
  }
  return report;
}

/** Which predicate is the one standing between this actor and the record. */
export function mutationExposes(
  actor: IsolationActor,
  mutated: ScopePredicate,
): boolean {
  if (actor === 'FOREIGN_TENANT') return mutated === 'TENANT';
  // The sibling school shares the tenant; only the leaf predicate separates
  // it. A RESOURCE mutation alone is still contained by the SCHOOL predicate.
  return mutated === 'SCHOOL';
}

export function matrixPassed(report: MatrixReport): boolean {
  return (
    report.baselineLeaks.length === 0 &&
    report.undetectedMutations.length === 0 &&
    report.missingPathClasses.length === 0
  );
}
