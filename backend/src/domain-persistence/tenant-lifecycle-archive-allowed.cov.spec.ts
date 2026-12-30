import { TenantLifecycleService } from './tenant-lifecycle.service';
import { decideLifecycleEdge } from './tenant-lifecycle-edges.helper';

jest.mock('../common/graph-domain-persistence-policy-helper', () => ({
  ...jest.requireActual('../common/graph-domain-persistence-policy-helper'),
  ARCHIVE_ALLOWED_FROM: ['SUSPENDED'],
}));

const OPERATOR = '00000000-0000-4000-8000-0000000000a9';
const TENANT = '00000000-0000-4000-8000-0000000000a1';
const INTENT = '00000000-0000-4000-8000-0000000000ac';
const now = new Date('2026-11-18T00:00:00Z');

describe('decideLifecycleEdge archive from an allowed state', () => {
  const base = {
    operation: 'archive' as const,
    currentState: 'SUSPENDED',
    archivedFrom: null,
    body: {},
    now,
  };

  it('allows archive at a future effective time', () => {
    const at = new Date('2026-12-01T00:00:00Z');
    expect(decideLifecycleEdge({ ...base, requestedEffectiveAt: at })).toEqual({
      allowed: true,
      to: 'ARCHIVED',
      effectiveAt: at,
    });
    expect(
      decideLifecycleEdge({ ...base, requestedEffectiveAt: now }),
    ).toMatchObject({ allowed: true });
  });

  it('refuses a missing, invalid or backdated effective time', () => {
    for (const at of [
      undefined,
      new Date('nope'),
      new Date('2026-11-17T23:59:59Z'),
    ]) {
      expect(
        decideLifecycleEdge({ ...base, requestedEffectiveAt: at }),
      ).toEqual({ allowed: false, reason: 'BACKDATED_EFFECTIVE_TIME' });
    }
  });

  it('refuses erasure flags before any edge decision', () => {
    expect(
      decideLifecycleEdge({
        ...base,
        body: { purge: true },
        requestedEffectiveAt: now,
      }),
    ).toEqual({ allowed: false, reason: 'ERASURE_FLAG' });
  });
});

describe('TenantLifecycleService archive from an allowed state', () => {
  function harness(transitions: Record<string, unknown>[]) {
    const store = {
      findFirst: jest.fn(async ({ where, orderBy }: any) => {
        if (where.intent_id)
          return (
            transitions.find((t) => t.intent_id === where.intent_id) ?? null
          );
        return orderBy ? (transitions[transitions.length - 1] ?? null) : null;
      }),
      create: jest.fn(async ({ data }: any) => {
        const row = { ...data, created_at: new Date() };
        transitions.push(row);
        return row;
      }),
    };
    const tx = { tenant_lifecycle_transitions: store };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ id: TENANT }) },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    return {
      service: new TenantLifecycleService(prisma as never, audit as never),
      store,
      audit,
    };
  }
  const dto = {
    reason: 'inactive',
    effective_at: '2099-01-01T00:00:00Z',
    intent_id: INTENT,
  };

  it('appends an ARCHIVED transition from the prior state, and replays the same intent without a second row', async () => {
    const h = harness([
      {
        tenant_id: TENANT,
        version: 1,
        from_state: 'ACTIVE',
        to_state: 'SUSPENDED',
        intent_id: 'old',
        request_digest: 'x',
        created_at: new Date(),
      },
    ]);
    const first = await h.service.archive(OPERATOR, TENANT, dto);
    expect(h.store.create).toHaveBeenCalledTimes(1);
    expect(h.store.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      version: 2,
      from_state: 'SUSPENDED',
      to_state: 'ARCHIVED',
      intent_id: INTENT,
    });
    expect(h.audit.logAwait.mock.calls[0][0]).toMatchObject({
      tenantId: TENANT,
      changes: { from: 'SUSPENDED', to: 'ARCHIVED', version: 2 },
    });
    const again = await h.service.archive(OPERATOR, TENANT, dto);
    expect(again).toEqual(first);
    expect(h.store.create).toHaveBeenCalledTimes(1);
  });

  it('archives a tenant with no recorded state as an undecided edge', async () => {
    const h = harness([]);
    await expect(
      h.service.archive(OPERATOR, TENANT, dto),
    ).rejects.toMatchObject({
      response: { details: { reason: 'UNDECIDED_EDGE' } },
    });
  });
});
