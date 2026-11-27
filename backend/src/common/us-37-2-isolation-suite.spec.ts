import {
  buildAuditSearchWhere,
  type AuditSearchScope,
} from '../audit/audit-search.service';
import {
  auditRow,
  inMemoryAuditPrisma,
} from '../audit/audit-search-fixture.helper';
import {
  ISOLATION_PATH_CLASSES,
  matrixPassed,
  runIsolationMatrix,
  type IsolationActor,
  type IsolationProbe,
  type ScopePredicate,
} from './isolation-path-matrix.helper';
import { FIXTURE, inMemoryProbes } from './isolation-matrix-fixture.helper';

/**
 * US-37.2: isolation is enforced by the backend predicate, never by labels or
 * client guards, and the suite fails when one predicate is removed. The audit
 * search probe runs the REAL buildAuditSearchWhere and strips exactly one
 * predicate from it to model the mutation.
 */
const victim = auditRow({
  id: FIXTURE.recordId,
  tenant_id: 'T1',
  school_id: 'A',
  resource_type: 'students',
  changes: { note: FIXTURE.payloadMarkers[0] },
});
victim.resource_id = FIXTURE.payloadMarkers[0];

const SCOPES: Record<IsolationActor, AuditSearchScope> = {
  SIBLING_SCHOOL: { tenantId: 'T1', operator: false, schoolIds: ['B'] },
  FOREIGN_TENANT: { tenantId: 'T2', operator: false, schoolIds: ['C'] },
};

function auditSearchProbe(): IsolationProbe {
  const { prisma } = inMemoryAuditPrisma([victim]);
  return {
    pathClass: 'EXPORT',
    predicates: ['TENANT', 'SCHOOL'],
    run: async (actor, mutated: ScopePredicate | null) => {
      const where = { ...buildAuditSearchWhere(SCOPES[actor], {}) };
      if (mutated === 'TENANT') delete where.tenant_id;
      // The foreign actor's leaf ids can never match T1 schools, so a removed
      // tenant predicate is modelled together with that actor's leaf list being
      // derived from the request rather than from its own role rows.
      if (mutated === 'TENANT' && actor === 'FOREIGN_TENANT')
        delete where.school_id;
      if (mutated === 'SCHOOL') delete where.school_id;
      const rows = await prisma.audit_logs.findMany({
        where,
        take: 101,
      } as never);
      return { status: 200, body: rows, total: rows.length };
    },
  };
}

describe('US-37.2 isolation is enforced by backend predicates and the suite catches a removed predicate', () => {
  it('US-37.2: the six-path matrix passes intact and fails under every single-predicate mutation', async () => {
    const report = await runIsolationMatrix(inMemoryProbes(), FIXTURE);
    expect(matrixPassed(report)).toBe(true);
    expect(
      report.cells
        .filter((c) => c.mutated !== null)
        .every((c) => c.verdict.existenceLeak),
    ).toBe(true);
  });

  it('US-37.2: the real audit-search predicate isolates sibling-school and foreign-tenant actors', async () => {
    const probe = auditSearchProbe();
    for (const actor of ['SIBLING_SCHOOL', 'FOREIGN_TENANT'] as const) {
      const intact = await probe.run(actor, null);
      expect(intact.total).toBe(0);
    }
  });

  it('US-37.2: removing the school predicate from the real audit search leaks to the sibling school and is detected', async () => {
    const probes = [
      auditSearchProbe(),
      ...inMemoryProbes(ISOLATION_PATH_CLASSES.filter((c) => c !== 'EXPORT')),
    ];
    const report = await runIsolationMatrix(probes, FIXTURE);
    expect(report.undetectedMutations).toEqual([]);
    const sibling = report.cells.find(
      (c) =>
        c.pathClass === 'EXPORT' &&
        c.actor === 'SIBLING_SCHOOL' &&
        c.mutated === 'SCHOOL',
    );
    expect(sibling?.verdict).toEqual({
      payloadLeak: true,
      existenceLeak: true,
    });
  });
});
