import { MfaBindingStore, type FactorBindingRow } from './mfa-binding.store';

const raw = (over: Record<string, unknown> = {}) => ({
  id: 'b1',
  user_id: 'u1',
  provider_factor_id: 'pf1',
  status: 'ACTIVE',
  factor_version: 3,
  enrolment_session_id: 's1',
  enrolment_generation: 2,
  enrolment_handle_digest: 'h',
  enrolment_tenant_id: 't1',
  replaces_binding_id: null,
  last_verified_step: BigInt(7),
  pending_expires_at: new Date(5000),
  ...over,
});

function build() {
  const m = {
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: 'new' }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const db = {
    mfa_factor_bindings: m,
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) =>
      fn({ mfa_factor_bindings: m }),
    ),
  };
  return { m, db, store: new MfaBindingStore(db as never) };
}
const binding = (over: Partial<FactorBindingRow> = {}): FactorBindingRow => ({
  id: 'b1',
  userId: 'u1',
  providerFactorId: 'pf1',
  status: 'PENDING',
  factorVersion: 1,
  enrolmentSessionId: 's1',
  enrolmentGeneration: 2,
  enrolmentHandleDigest: 'h',
  enrolmentTenantId: 't1',
  replacesBindingId: null,
  lastVerifiedStep: null,
  pendingExpiresAt: new Date(5000),
  ...over,
});

describe('MfaBindingStore', () => {
  it('active: user-scoped, oldest first, capped at two, mapped to camelCase with numeric step', async () => {
    const t = build();
    t.m.findMany.mockResolvedValue([
      raw(),
      raw({ id: 'b2', last_verified_step: null }),
    ]);
    const rows = await t.store.active('u1');
    expect(t.m.findMany).toHaveBeenCalledWith({
      where: { user_id: 'u1', status: 'ACTIVE' },
      orderBy: { activated_at: 'asc' },
      take: 2,
    });
    expect(rows[0]).toMatchObject({
      id: 'b1',
      userId: 'u1',
      providerFactorId: 'pf1',
      factorVersion: 3,
      enrolmentTenantId: 't1',
      lastVerifiedStep: 7,
    });
    expect(rows[1].lastVerifiedStep).toBeNull();
  });

  it('find: scopes by user id so another user cannot read a binding', async () => {
    const t = build();
    await expect(t.store.find('u1', 'b1')).resolves.toBeNull();
    expect(t.m.findFirst).toHaveBeenCalledWith({
      where: { id: 'b1', user_id: 'u1' },
    });
    t.m.findFirst.mockResolvedValue(raw());
    await expect(t.store.find('u1', 'b1')).resolves.toMatchObject({ id: 'b1' });
  });

  it('maps any database failure to an opaque error', async () => {
    const t = build();
    t.m.findMany.mockRejectedValue(new Error('pg secret detail'));
    await expect(t.store.active('u1')).rejects.not.toThrow(/secret detail/);
  });

  const input = {
    userId: 'u1',
    providerFactorId: 'pf',
    sessionId: 's',
    generation: 1,
    handleDigest: 'h',
    tenantId: null,
    replacesBindingId: 'old',
    intentId: 'i1',
    pendingExpiresAt: new Date(9),
  };

  it('createPending stores a PENDING binding bound to the session', async () => {
    const t = build();
    await expect(t.store.createPending(input)).resolves.toBe('new');
    expect(t.m.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'u1', enrol_intent_id: 'i1' },
      select: { id: true },
    });
    expect(t.m.create.mock.calls[0][0].data).toMatchObject({
      user_id: 'u1',
      status: 'PENDING',
      enrolment_session_id: 's',
      enrolment_generation: 1,
      enrolment_handle_digest: 'h',
      enrolment_tenant_id: null,
      replaces_binding_id: 'old',
      enrol_intent_id: 'i1',
    });
  });

  it('createPending refuses a replayed intent and abandons the earlier pending binding', async () => {
    const t = build();
    t.m.findFirst.mockResolvedValue({ id: 'used' });
    await expect(t.store.createPending(input)).resolves.toBeNull();
    expect(t.m.create).not.toHaveBeenCalled();
    expect(t.m.updateMany).toHaveBeenCalledWith({
      where: { id: 'used', user_id: 'u1', status: 'PENDING' },
      data: { status: 'ABANDONED', ended_at: expect.any(Date) },
    });
  });

  describe('activate', () => {
    it('activates a first factor with a single predicated CAS', async () => {
      const t = build();
      await expect(t.store.activate(binding(), 42, 1000)).resolves.toBe(true);
      expect(t.m.updateMany).toHaveBeenCalledTimes(1);
      expect(t.m.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'b1',
          user_id: 'u1',
          status: 'PENDING',
          pending_expires_at: { gt: new Date(1000) },
        },
        data: {
          status: 'ACTIVE',
          activated_at: new Date(1000),
          last_verified_step: BigInt(42),
        },
      });
    });

    it('retires the replaced factor first, within the same transaction', async () => {
      const t = build();
      await expect(
        t.store.activate(binding({ replacesBindingId: 'old' }), 1, 1000),
      ).resolves.toBe(true);
      expect(t.m.updateMany.mock.calls[0][0]).toEqual({
        where: { id: 'old', user_id: 'u1', status: 'ACTIVE' },
        data: { status: 'REPLACED', ended_at: new Date(1000) },
      });
      expect(t.db.$transaction).toHaveBeenCalledTimes(1);
    });

    it('returns false when the replaced factor changed underneath', async () => {
      const t = build();
      t.m.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        t.store.activate(binding({ replacesBindingId: 'old' }), 1, 1000),
      ).resolves.toBe(false);
      expect(t.m.updateMany).toHaveBeenCalledTimes(1);
    });

    it('returns false when the pending binding expired or was taken', async () => {
      const t = build();
      t.m.updateMany.mockResolvedValue({ count: 0 });
      await expect(t.store.activate(binding(), 1, 1000)).resolves.toBe(false);
    });
  });

  it('recordStep: only a strictly newer step wins on an ACTIVE binding', async () => {
    const t = build();
    await expect(
      t.store.recordStep(binding({ status: 'ACTIVE' }), 9),
    ).resolves.toBe(true);
    expect(t.m.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'b1',
        user_id: 'u1',
        status: 'ACTIVE',
        OR: [
          { last_verified_step: null },
          { last_verified_step: { lt: BigInt(9) } },
        ],
      },
      data: { last_verified_step: BigInt(9) },
    });
    t.m.updateMany.mockResolvedValue({ count: 0 });
    await expect(t.store.recordStep(binding(), 9)).resolves.toBe(false);
  });
});
