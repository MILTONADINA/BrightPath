import { TenantLifecycleService } from './tenant-lifecycle.service';

const OPERATOR = '00000000-0000-4000-8000-0000000000a9';
const TENANT = '00000000-0000-4000-8000-0000000000a1';
const INTENT = '00000000-0000-4000-8000-0000000000ac';

function harness(transitions: Record<string, unknown>[]) {
  const store = {
    findFirst: jest.fn(async ({ where, orderBy }) => {
      if (where.intent_id) {
        return transitions.find((t) => t.intent_id === where.intent_id) ?? null;
      }
      return orderBy ? (transitions[transitions.length - 1] ?? null) : null;
    }),
    create: jest.fn(async ({ data }) => {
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
    prisma,
  };
}

const archiveDto = {
  reason: 'inactive',
  effective_at: '2026-11-10T00:00:00Z',
  intent_id: INTENT,
};

describe('BP-TENANT-ARCHIVE-001 tenant archive and restore', () => {
  it('refuses to archive an ACTIVE tenant (forbidden edge)', async () => {
    const h = harness([
      {
        tenant_id: TENANT,
        version: 1,
        from_state: null,
        to_state: 'ACTIVE',
        effective_at: new Date(),
        created_at: new Date(),
      },
    ]);
    await expect(
      h.service.archive(OPERATOR, TENANT, archiveDto),
    ).rejects.toMatchObject({
      response: {
        code: 'TENANT.LIFECYCLE.EDGE_FORBIDDEN',
        details: { reason: 'FORBIDDEN_EDGE' },
      },
    });
    expect(h.store.create).not.toHaveBeenCalled();
  });

  it('refuses every archive edge while the archivable states are undecided', async () => {
    const h = harness([
      {
        tenant_id: TENANT,
        version: 1,
        from_state: 'ACTIVE',
        to_state: 'CANCELED',
        effective_at: new Date(),
        created_at: new Date(),
      },
    ]);
    await expect(
      h.service.archive(OPERATOR, TENANT, archiveDto),
    ).rejects.toMatchObject({
      response: { details: { reason: 'UNDECIDED_EDGE' } },
    });
  });

  it('restores an archived tenant to the state it was archived from, appending history', async () => {
    const rows = [
      {
        tenant_id: TENANT,
        version: 1,
        from_state: 'ACTIVE',
        to_state: 'CANCELED',
        effective_at: new Date(),
        created_at: new Date(),
      },
      {
        tenant_id: TENANT,
        version: 2,
        from_state: 'CANCELED',
        to_state: 'ARCHIVED',
        effective_at: new Date(),
        created_at: new Date(),
      },
    ];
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
    expect(rows).toHaveLength(3);
  });

  it('refuses restore of a tenant that is not archived', async () => {
    const h = harness([]);
    await expect(
      h.service.restore(OPERATOR, TENANT, { reason: 'x', intent_id: INTENT }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'NOT_ARCHIVED' } },
    });
  });

  it('answers an unknown tenant with an opaque not-found', async () => {
    const h = harness([]);
    h.prisma.tenants.findUnique.mockResolvedValueOnce(null);
    await expect(
      h.service.archive(OPERATOR, TENANT, archiveDto),
    ).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
  });
});
