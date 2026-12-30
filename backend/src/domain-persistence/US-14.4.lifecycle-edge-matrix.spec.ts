/**
 * US-14.4 / FR-011 (BP-BLUEPRINT-0092-R03-AC-001, BP-BLUEPRINT-0040-R02-AC-001):
 * every allowed and forbidden lifecycle edge is explicit with its effective
 * time; every archive edge stays denied while the archivable states are
 * undecided; restore keeps identity, scope and history; no single flag can
 * erase pending recovery or audit; an ordinary tenant role cannot reach the
 * operator-only lifecycle operations.
 */
import {
  ARCHIVE_ALLOWED_FROM,
  evaluateArchiveEdge,
  TENANT_LIFECYCLE_STATES,
} from '../common/graph-domain-persistence-policy-helper';
import { rolesForDomainPersistenceCapability } from '../common/capabilities/domain-persistence.capabilities';
import {
  decideLifecycleEdge,
  ERASURE_FLAGS,
  lookupLifecycleEdge,
  TENANT_LIFECYCLE_EDGE_MATRIX,
} from './tenant-lifecycle-edges.helper';
import { TenantLifecycleService } from './tenant-lifecycle.service';

const OPERATOR = '00000000-0000-4000-8000-0000000000a9';
const TENANT = '00000000-0000-4000-8000-0000000000a1';
const INTENT = '00000000-0000-4000-8000-0000000000ac';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const FROM = [null, ...TENANT_LIFECYCLE_STATES] as const;

function harness(transitions: Record<string, unknown>[]) {
  const store = {
    findFirst: jest.fn(async ({ where, orderBy }) => {
      if (where.intent_id)
        return transitions.find((t) => t.intent_id === where.intent_id) ?? null;
      return orderBy ? (transitions[transitions.length - 1] ?? null) : null;
    }),
    create: jest.fn(async ({ data }) => {
      const row = { ...data, created_at: new Date() };
      transitions.push(row);
      return row;
    }),
    update: jest.fn(),
    updateMany: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };
  const tx = { tenant_lifecycle_transitions: store };
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ id: TENANT }),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    service: new TenantLifecycleService(prisma as never, audit as never),
    store,
    prisma,
    audit,
  };
}

describe('US-14.4 tenant lifecycle edge matrix', () => {
  it('has exactly one explicit row per (operation, from state), no gaps and no duplicates', () => {
    expect(TENANT_LIFECYCLE_EDGE_MATRIX).toHaveLength(FROM.length * 2);
    for (const operation of ['archive', 'restore'] as const) {
      for (const from of FROM) {
        const rows = TENANT_LIFECYCLE_EDGE_MATRIX.filter(
          (e) => e.operation === operation && e.from === from,
        );
        expect(rows).toHaveLength(1);
        expect(['ALLOWED', 'FORBIDDEN', 'UNDECIDED']).toContain(rows[0].status);
        expect(rows[0].effectiveTime).toBe(
          operation === 'archive' ? 'REQUESTED_EFFECTIVE_AT' : 'COMMIT_TIME',
        );
      }
    }
  });

  it('keeps every archive edge denied while the archivable states are undecided', () => {
    expect(ARCHIVE_ALLOWED_FROM).toEqual([]);
    for (const from of FROM) {
      const edge = lookupLifecycleEdge('archive', from);
      expect(edge.status).not.toBe('ALLOWED');
      // The matrix agrees with the policy helper for every state.
      const verdict = evaluateArchiveEdge(from);
      expect(verdict.allowed).toBe(false);
      if (!verdict.allowed) expect(edge.reason).toBe(verdict.reason);
    }
    expect(lookupLifecycleEdge('archive', 'ACTIVE')).toMatchObject({
      status: 'FORBIDDEN',
      reason: 'FORBIDDEN_EDGE',
    });
    expect(lookupLifecycleEdge('archive', 'ARCHIVED')).toMatchObject({
      status: 'FORBIDDEN',
      reason: 'FORBIDDEN_EDGE',
    });
    expect(lookupLifecycleEdge('archive', 'CANCELED')).toMatchObject({
      status: 'UNDECIDED',
      reason: 'UNDECIDED_EDGE',
    });
  });

  it('allows restore only from ARCHIVED, back to the archived-from state at commit time', () => {
    for (const from of FROM) {
      expect(lookupLifecycleEdge('restore', from).status).toBe(
        from === 'ARCHIVED' ? 'ALLOWED' : 'FORBIDDEN',
      );
    }
    expect(
      decideLifecycleEdge({
        operation: 'restore',
        currentState: 'ARCHIVED',
        archivedFrom: 'SUSPENDED',
        body: {},
        now: NOW,
      }),
    ).toEqual({
      allowed: true,
      to: 'SUSPENDED',
      effectiveAt: NOW,
    });
    for (const archivedFrom of [null, 'ARCHIVED', 'NOT_A_STATE']) {
      expect(
        decideLifecycleEdge({
          operation: 'restore',
          currentState: 'ARCHIVED',
          archivedFrom,
          body: {},
          now: NOW,
        }),
      ).toEqual({
        allowed: false,
        reason: 'NOT_ARCHIVED',
      });
    }
  });

  it('an unknown stored state is forbidden, never inferred', () => {
    expect(
      decideLifecycleEdge({
        operation: 'restore',
        currentState: 'GHOST',
        archivedFrom: 'ACTIVE',
        body: {},
        now: NOW,
      }),
    ).toEqual({
      allowed: false,
      reason: 'FORBIDDEN_EDGE',
    });
  });

  it('refuses a backdated archive effective time (checked only after the edge itself is allowed)', () => {
    // No archive edge is allowed today, so the edge verdict wins over the time check.
    expect(
      decideLifecycleEdge({
        operation: 'archive',
        currentState: 'CANCELED',
        archivedFrom: null,
        requestedEffectiveAt: new Date('2020-01-01T00:00:00Z'),
        body: {},
        now: NOW,
      }),
    ).toEqual({ allowed: false, reason: 'UNDECIDED_EDGE' });
  });

  it('a single flag cannot erase pending recovery or audit', () => {
    expect(Array.from(ERASURE_FLAGS).length).toBeGreaterThan(0);
    for (const flag of ERASURE_FLAGS) {
      expect(
        decideLifecycleEdge({
          operation: 'restore',
          currentState: 'ARCHIVED',
          archivedFrom: 'CANCELED',
          body: { [flag]: true },
          now: NOW,
        }),
      ).toEqual({
        allowed: false,
        reason: 'ERASURE_FLAG',
      });
    }
  });

  it('restore through the service appends one row, keeps the tenant id and history, and deletes nothing', async () => {
    const rows = [
      {
        tenant_id: TENANT,
        version: 1,
        from_state: 'ACTIVE',
        to_state: 'CANCELED',
        effective_at: NOW,
        created_at: NOW,
      },
      {
        tenant_id: TENANT,
        version: 2,
        from_state: 'CANCELED',
        to_state: 'ARCHIVED',
        effective_at: NOW,
        created_at: NOW,
      },
    ];
    const snapshot = JSON.stringify(rows);
    const h = harness(rows);
    const view = await h.service.restore(OPERATOR, TENANT, {
      reason: 'returning',
      intent_id: INTENT,
    });
    expect(view).toMatchObject({
      tenant_id: TENANT,
      version: 3,
      from_state: 'ARCHIVED',
      to_state: 'CANCELED',
    });
    expect(JSON.stringify(rows.slice(0, 2))).toBe(snapshot);
    for (const fn of [
      h.store.update,
      h.store.updateMany,
      h.store.delete,
      h.store.deleteMany,
      h.prisma.tenants.update,
      h.prisma.tenants.delete,
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
    expect(h.audit.logAwait).toHaveBeenCalledTimes(1);
    expect(h.audit.logAwait.mock.calls[0][0]).toMatchObject({
      tenantId: TENANT,
      resourceId: TENANT,
    });
  });

  it('archive of an ACTIVE tenant is refused through the service without writing', async () => {
    const h = harness([
      {
        tenant_id: TENANT,
        version: 1,
        from_state: null,
        to_state: 'ACTIVE',
        effective_at: NOW,
        created_at: NOW,
      },
    ]);
    await expect(
      h.service.archive(OPERATOR, TENANT, {
        reason: 'inactive',
        effective_at: '2030-01-01T00:00:00Z',
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({
      response: {
        code: 'TENANT.LIFECYCLE.EDGE_FORBIDDEN',
        details: { reason: 'FORBIDDEN_EDGE' },
      },
    });
    expect(h.store.create).not.toHaveBeenCalled();
    expect(h.audit.logAwait).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0040-R02: ordinary tenant roles never hold the operator lifecycle capabilities', () => {
    for (const capability of [
      'tenant.provision',
      'tenant.archive',
      'tenant.restore',
    ]) {
      const roles = rolesForDomainPersistenceCapability(capability);
      expect(roles).not.toContain('admin');
      expect(roles).not.toContain('school_admin');
      expect(roles).not.toContain('teacher');
    }
  });
});
