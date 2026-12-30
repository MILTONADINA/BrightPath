import {
  ISOLATION_PATH_CLASSES,
  type IsolationActor,
  type IsolationPathClass,
  type IsolationProbe,
  type ProbeObservation,
  type ProtectedFixture,
  type ScopePredicate,
} from './isolation-path-matrix.helper';

/**
 * In-memory fixture for the Feature 37 isolation matrix specs.
 *
 * Victim record: tenant T1, leaf school A. Actors:
 * - SIBLING_SCHOOL: school-scoped principal in T1 / school B. The SCHOOL
 *   predicate is the one standing between it and the record.
 * - FOREIGN_TENANT: tenant-wide principal of T2 (ADR-006 tenant-wide actor,
 *   no leaf list). The TENANT predicate is the one standing between it and
 *   the record.
 *
 * Every path class reads through one filter that applies exactly the
 * predicates it is given, so removing one is a faithful single mutation.
 */
export const VICTIM = {
  id: '0d000000-0000-4000-8000-00000000a001',
  tenant_id: 'T1',
  organization_id: 'A',
  payload: 'SECRET-CLINICAL-NOTE-7731',
};

export const FIXTURE: ProtectedFixture = {
  payloadMarkers: [VICTIM.payload],
  recordId: VICTIM.id,
};

const ACTOR_SCOPE: Record<
  IsolationActor,
  { tenant: string; orgs: string[] | null }
> = {
  SIBLING_SCHOOL: { tenant: 'T1', orgs: ['B'] },
  FOREIGN_TENANT: { tenant: 'T2', orgs: null },
};

export function visibleRows(
  actor: IsolationActor,
  mutated: ScopePredicate | null,
) {
  const scope = ACTOR_SCOPE[actor];
  return [VICTIM].filter(
    (row) =>
      (mutated === 'TENANT' || row.tenant_id === scope.tenant) &&
      (mutated === 'SCHOOL' ||
        scope.orgs === null ||
        scope.orgs.includes(row.organization_id)),
  );
}

/** Each path class shapes its observation the way that path discloses data. */
function observe(
  pathClass: IsolationPathClass,
  rows: (typeof VICTIM)[],
): ProbeObservation {
  switch (pathClass) {
    case 'FILE':
      return rows.length
        ? { status: 200, body: `file:${rows[0].id}:${rows[0].payload}` }
        : { status: 404, body: { code: 'FILE.NOT_FOUND' } };
    case 'EVENT':
      return {
        status: 200,
        body: { events: rows.map((r) => ({ id: r.id, data: r.payload })) },
      };
    case 'JOB':
      // A job reports only a count: existence leaks through the total.
      return {
        status: 200,
        body: { processed: rows.length },
        total: rows.length,
      };
    case 'PROVIDER':
      return { status: 200, body: { callbacks: rows.map((r) => r.id) } };
    case 'OFFLINE':
      return { status: 200, body: { delta: rows } };
    case 'EXPORT':
      return {
        status: 200,
        body: rows.map((r) => `${r.id},${r.payload}`).join('\n'),
        total: rows.length,
      };
  }
}

export function inMemoryProbes(
  classes: readonly IsolationPathClass[] = ISOLATION_PATH_CLASSES,
  read: typeof visibleRows = visibleRows,
): IsolationProbe[] {
  return classes.map((pathClass) => ({
    pathClass,
    predicates: ['TENANT', 'SCHOOL'] as ScopePredicate[],
    run: (actor: IsolationActor, mutated: ScopePredicate | null) =>
      Promise.resolve(observe(pathClass, read(actor, mutated))),
  }));
}
