import { MfaBindingStore, type FactorBindingRow } from './mfa-binding.store';
import { DomainException } from '../../common/errors/domain.exception';

const NOW = 1_700_000_000_000;

const raw = (over: Record<string, unknown> = {}) => ({
  id: 'b-1',
  user_id: 'u-1',
  provider_factor_id: 'pf-1',
  status: 'ACTIVE',
  factor_version: 1,
  enrolment_session_id: 's-1',
  enrolment_generation: 2,
  enrolment_handle_digest: 'h',
  enrolment_tenant_id: null,
  replaces_binding_id: null,
  last_verified_step: 7n,
  pending_expires_at: new Date(NOW),
  ...over,
});

function makeDb() {
  const t = {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn().mockResolvedValue({ id: 'b-new' }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const db = {
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn({ mfa_factor_bindings: t })),
    mfa_factor_bindings: t,
  };
  return { db, t, store: new MfaBindingStore(db as never) };
}

const binding = (over: Partial<FactorBindingRow> = {}): FactorBindingRow => ({
  id: 'b-1',
  userId: 'u-1',
  providerFactorId: 'pf-1',
  status: 'PENDING',
  factorVersion: 1,
  enrolmentSessionId: 's',
  enrolmentGeneration: 1,
  enrolmentHandleDigest: 'h',
  enrolmentTenantId: null,
  replacesBindingId: null,
  lastVerifiedStep: null,
  pendingExpiresAt: new Date(NOW + 1000),
  ...over,
});

describe('MfaBindingStore', () => {
  it('maps active rows scoped to the user', async () => {
    const { t, store } = makeDb();
    t.findMany.mockResolvedValue([raw(), raw({ id: 'b-2', last_verified_step: null })]);
    const rows = await store.active('u-1');
    expect(t.findMany.mock.calls[0][0].where).toEqual({ user_id: 'u-1', status: 'ACTIVE' });
    expect(rows[0]).toMatchObject({ id: 'b-1', userId: 'u-1', lastVerifiedStep: 7 });
    expect(rows[1].lastVerifiedStep).toBeNull();
  });

  it('find returns the mapped row or null, scoped to the user', async () => {
    const { t, store } = makeDb();
    t.findFirst.mockResolvedValueOnce(raw());
    await expect(store.find('u-1', 'b-1')).resolves.toMatchObject({ id: 'b-1' });
    expect(t.findFirst.mock.calls[0][0].where).toEqual({ id: 'b-1', user_id: 'u-1' });
    t.findFirst.mockResolvedValueOnce(null);
    await expect(store.find('u-1', 'b-x')).resolves.toBeNull();
  });

  it('maps database failure to ceremony unavailable', async () => {
    const { t, store } = makeDb();
    t.findMany.mockRejectedValue(new Error('down'));
    await expect(store.active('u-1')).rejects.toBeInstanceOf(DomainException);
  });

  const pending = {
    userId: 'u-1',
    providerFactorId: 'pf',
    sessionId: 's',
    generation: 1,
    handleDigest: 'h',
    tenantId: 't-1',
    replacesBindingId: null,
    intentId: 'i-1',
    pendingExpiresAt: new Date(NOW),
  };

  it('createPending creates a pending binding', async () => {
    const { t, store } = makeDb();
    t.findFirst.mockResolvedValue(null);
    await expect(store.createPending(pending)).resolves.toBe('b-new');
    expect(t.create.mock.calls[0][0].data).toMatchObject({ status: 'PENDING', enrol_intent_id: 'i-1' });
  });

  it('createPending abandons and returns null on a reused intent', async () => {
    const { t, store } = makeDb();
    t.findFirst.mockResolvedValue({ id: 'b-old' });
    await expect(store.createPending(pending)).resolves.toBeNull();
    expect(t.create).not.toHaveBeenCalled();
    expect(t.updateMany.mock.calls[0][0].where).toEqual({
      id: 'b-old',
      user_id: 'u-1',
      status: 'PENDING',
    });
  });

  it('activate promotes a pending binding', async () => {
    const { t, store } = makeDb();
    await expect(store.activate(binding(), 5, NOW)).resolves.toBe(true);
    expect(t.updateMany).toHaveBeenCalledTimes(1);
    expect(t.updateMany.mock.calls[0][0].data.last_verified_step).toBe(5n);
  });

  it('activate retires the replaced factor first', async () => {
    const { t, store } = makeDb();
    await expect(store.activate(binding({ replacesBindingId: 'b-0' }), 5, NOW)).resolves.toBe(true);
    expect(t.updateMany.mock.calls[0][0].where).toMatchObject({ id: 'b-0', status: 'ACTIVE' });
  });

  it('activate is false when the replaced factor CAS loses', async () => {
    const { t, store } = makeDb();
    t.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(store.activate(binding({ replacesBindingId: 'b-0' }), 5, NOW)).resolves.toBe(false);
    expect(t.updateMany).toHaveBeenCalledTimes(1);
  });

  it('activate is false when the pending CAS loses', async () => {
    const { t, store } = makeDb();
    t.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(store.activate(binding(), 5, NOW)).resolves.toBe(false);
  });

  it('recordStep accepts only a newer step', async () => {
    const { t, store } = makeDb();
    await expect(store.recordStep(binding({ status: 'ACTIVE' }), 9)).resolves.toBe(true);
    expect(t.updateMany.mock.calls[0][0].where.OR).toEqual([
      { last_verified_step: null },
      { last_verified_step: { lt: 9n } },
    ]);
    t.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(store.recordStep(binding(), 9)).resolves.toBe(false);
  });
});
