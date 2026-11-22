import { SystemEmailIssuanceStore } from './system-email-issuance.store';
import {
  isIssuanceDuplicate,
  SYSTEM_EMAIL_CLASS,
  SYSTEM_EMAIL_PURPOSES,
  type SystemEmailEffect,
  type SystemEmailTransaction,
} from './system-email-issuance.types';

const sourceId = '00000000-0000-4000-8000-000000000001';
const fingerprint = 'a'.repeat(64);
const purpose = 'PASSWORD_RECOVERY_LINK' as const;
const duplicate = {
  code: 'P2002',
  meta: { target: ['purpose', 'source_id', 'generation'] },
};
const key = { purpose, source_id: sourceId, generation: 0 };

function fixture() {
  const initial: SystemEmailEffect = {
    id: '00000000-0000-4000-8000-000000000002',
    scope_class: SYSTEM_EMAIL_CLASS,
    purpose,
    issuance_id: sourceId,
    state: 'RESERVED',
    provider_reference: null,
    created_at: new Date(0),
    updated_at: new Date(0),
    initiated_at: null,
    reconciled_at: null,
  };
  let row = { ...initial };
  const issuance = {
    id: sourceId,
    scope_class: SYSTEM_EMAIL_CLASS,
    ...key,
    fingerprint,
  };
  const createIssuance = jest.fn().mockResolvedValue(issuance);
  const findIssuance = jest.fn().mockResolvedValue(issuance);
  const createEffect = jest.fn().mockResolvedValue(row);
  const findEffect = jest.fn().mockImplementation(async () => ({ ...row }));
  const updateEffect = jest.fn().mockImplementation(async ({ where, data }) => {
    if (
      where.state &&
      typeof where.state === 'string' &&
      where.state !== row.state
    )
      return { count: 0 };
    row = { ...row, ...data };
    return { count: 1 };
  });
  const audit = jest.fn().mockResolvedValue({ id: 'audit' });
  const tx = {
    system_email_issuances: {
      create: createIssuance,
      findUnique: findIssuance,
    },
    system_email_effects: {
      create: createEffect,
      findFirst: findEffect,
      updateMany: updateEffect,
    },
    system_email_audit: { create: audit },
  } as SystemEmailTransaction;
  const transaction = jest.fn(
    async <T>(
      work: (client: SystemEmailTransaction) => Promise<T>,
    ): Promise<T> => {
      const snapshot = { ...row };
      try {
        return await work(tx);
      } catch (error) {
        row = snapshot;
        throw error;
      }
    },
  );
  return {
    store: new SystemEmailIssuanceStore({ $transaction: transaction }),
    transaction,
    createIssuance,
    findIssuance,
    createEffect,
    findEffect,
    updateEffect,
    audit,
    current: () => row,
    set: (data: Partial<SystemEmailEffect>) => {
      row = { ...row, ...data };
    },
  };
}

describe('SystemEmailIssuanceStore slice A', () => {
  it.each(SYSTEM_EMAIL_PURPOSES)(
    'reserves %s with its effect and audit in one transaction',
    async (entry) => {
      const f = fixture();
      await f.store.reserve(entry, sourceId, 0, fingerprint);
      expect(f.transaction).toHaveBeenCalledTimes(1);
      expect(f.createIssuance).toHaveBeenCalledWith({
        data: {
          ...key,
          purpose: entry,
          fingerprint,
          scope_class: SYSTEM_EMAIL_CLASS,
        },
      });
      expect(f.createEffect).toHaveBeenCalledWith({
        data: {
          scope_class: SYSTEM_EMAIL_CLASS,
          purpose: entry,
          issuance_id: sourceId,
          state: 'RESERVED',
        },
      });
      expect(f.audit).toHaveBeenCalledWith({
        data: expect.objectContaining({
          event: 'RESERVED',
          effect_id: f.current().id,
          issuance_id: sourceId,
          service_principal: 'system-email-store',
          catalogue_version: 'ESE-slice-A-v1',
        }),
      });
    },
  );

  it('returns the retained exact-key effect on replay without a second write', async () => {
    const f = fixture();
    f.createIssuance.mockRejectedValue(duplicate);
    f.set({ state: 'INDETERMINATE' });
    expect(
      (await f.store.reserve(purpose, sourceId, 0, fingerprint)).state,
    ).toBe('INDETERMINATE');
    expect(f.transaction).toHaveBeenCalledTimes(2);
    expect(f.findIssuance).toHaveBeenCalledWith({
      where: { purpose_source_id_generation: key },
    });
    expect(f.findEffect).toHaveBeenCalledWith({
      where: {
        scope_class: SYSTEM_EMAIL_CLASS,
        purpose,
        issuance_id: sourceId,
      },
    });
    expect(f.createEffect).not.toHaveBeenCalled();
    expect(f.audit).not.toHaveBeenCalled();
  });

  it('fingerprint mutation guard rejects changed content on exact-key replay', async () => {
    const f = fixture();
    f.createIssuance.mockRejectedValue(duplicate);
    await expect(
      f.store.reserve(purpose, sourceId, 0, 'b'.repeat(64)),
    ).rejects.toThrow('SYSTEM_EMAIL_FINGERPRINT_MISMATCH');
    expect(f.findEffect).not.toHaveBeenCalled();
  });

  it.each([null, { scope_class: 'CONTROL_PLANE' }])(
    'does not reuse a missing or foreign issuance %s',
    async (issuance) => {
      const f = fixture();
      f.createIssuance.mockRejectedValue(duplicate);
      f.findIssuance.mockResolvedValue(issuance);
      await expect(
        f.store.reserve(purpose, sourceId, 0, fingerprint),
      ).rejects.toEqual(duplicate);
    },
  );

  it('does not swallow an unrelated uniqueness failure or a missing effect', async () => {
    const f = fixture();
    const unrelated = { code: 'P2002', meta: { target: ['id'] } };
    f.createIssuance
      .mockRejectedValueOnce(unrelated)
      .mockRejectedValueOnce(duplicate);
    await expect(
      f.store.reserve(purpose, sourceId, 0, fingerprint),
    ).rejects.toEqual(unrelated);
    expect(f.findIssuance).not.toHaveBeenCalled();
    f.findEffect.mockResolvedValue(null);
    await expect(
      f.store.reserve(purpose, sourceId, 0, fingerprint),
    ).rejects.toEqual(duplicate);
  });

  it('CAS mutation guard permits exactly one winner among competing initiators', async () => {
    const f = fixture();
    expect(
      await Promise.all([
        f.store.casToIndeterminate(f.current().id),
        f.store.casToIndeterminate(f.current().id),
      ]),
    ).toEqual([true, false]);
    expect(f.updateEffect).toHaveBeenCalledWith({
      where: {
        id: f.current().id,
        scope_class: SYSTEM_EMAIL_CLASS,
        state: 'RESERVED',
      },
      data: expect.objectContaining({ state: 'INDETERMINATE' }),
    });
    expect(f.current().state).toBe('INDETERMINATE');
    expect(f.current().initiated_at).toBeInstanceOf(Date);
    expect(f.audit).toHaveBeenCalledTimes(1);
  });

  it('reference recording retains unknown state and refuses replacement', async () => {
    const f = fixture();
    await expect(
      f.store.recordProviderReference(f.current().id, 'ref'),
    ).rejects.toThrow('SYSTEM_EMAIL_NOT_INITIATED');
    f.set({ state: 'INDETERMINATE' });
    await f.store.recordProviderReference(f.current().id, 'ref');
    await f.store.recordProviderReference(f.current().id, 'ref');
    expect(f.current().state).toBe('INDETERMINATE');
    expect(f.current().provider_reference).toBe('ref');
    expect(f.audit).toHaveBeenCalledTimes(1);
    await expect(
      f.store.recordProviderReference(f.current().id, 'different'),
    ).rejects.toThrow('SYSTEM_EMAIL_REFERENCE_MISMATCH');
    expect(JSON.stringify(f.audit.mock.calls)).not.toContain(
      'provider_reference',
    );
  });

  it.each(['ACCEPTED', 'CONFIRMED', 'FAILED'] as const)(
    'records authenticated %s separately from initiation',
    async (outcome) => {
      const f = fixture();
      f.set({ state: 'INDETERMINATE' });
      await f.store.recordOutcome(f.current().id, outcome);
      await f.store.recordOutcome(f.current().id, outcome);
      expect(f.current().state).toBe(outcome);
      expect(f.current().reconciled_at).toBeInstanceOf(Date);
      expect(f.audit).toHaveBeenCalledTimes(1);
      expect(f.audit).toHaveBeenCalledWith({
        data: expect.objectContaining({ state: outcome, event: 'OUTCOME' }),
      });
    },
  );

  it.each(['RESERVED', 'CONFIRMED', 'FAILED'] as const)(
    'never reopens %s on reconciliation',
    async (state) => {
      const f = fixture();
      f.set({ state });
      await expect(
        f.store.recordOutcome(f.current().id, 'ACCEPTED'),
      ).rejects.toThrow('SYSTEM_EMAIL_INVALID_TRANSITION');
      expect(f.updateEffect).not.toHaveBeenCalled();
    },
  );

  it('allows ACCEPTED to progress to CONFIRMED but not regress', async () => {
    const f = fixture();
    f.set({ state: 'ACCEPTED' });
    await f.store.recordOutcome(f.current().id, 'CONFIRMED');
    await expect(
      f.store.recordOutcome(f.current().id, 'ACCEPTED'),
    ).rejects.toThrow('SYSTEM_EMAIL_INVALID_TRANSITION');
  });

  it.each(['reserve', 'cas', 'reference', 'outcome'])(
    'audit failure aborts %s transaction',
    async (operation) => {
      const f = fixture();
      const outage = new Error('audit unavailable');
      f.audit.mockRejectedValue(outage);
      const id = f.current().id;
      if (operation === 'reference' || operation === 'outcome')
        f.set({ state: 'INDETERMINATE' });
      const before = { ...f.current() };
      const action =
        operation === 'reserve'
          ? f.store.reserve(purpose, sourceId, 0, fingerprint)
          : operation === 'cas'
            ? f.store.casToIndeterminate(id)
            : operation === 'reference'
              ? f.store.recordProviderReference(id, 'ref')
              : f.store.recordOutcome(id, 'CONFIRMED');
      await expect(action).rejects.toBe(outage);
      expect(f.current()).toEqual(before);
      expect(f.transaction).toHaveBeenCalledTimes(1);
    },
  );

  it('refuses stale CAS writes for provider references and outcomes', async () => {
    const f = fixture();
    f.set({ state: 'INDETERMINATE' });
    f.updateEffect.mockResolvedValue({ count: 0 });
    await expect(
      f.store.recordProviderReference(f.current().id, 'ref'),
    ).rejects.toThrow('SYSTEM_EMAIL_CONCURRENT_TRANSITION');
    await expect(
      f.store.recordOutcome(f.current().id, 'CONFIRMED'),
    ).rejects.toThrow('SYSTEM_EMAIL_CONCURRENT_TRANSITION');
    expect(f.audit).not.toHaveBeenCalled();
  });

  it('refuses a missing effect and malformed reservation/reference', async () => {
    const f = fixture();
    f.findEffect.mockResolvedValue(null);
    await expect(
      f.store.recordOutcome(f.current().id, 'CONFIRMED'),
    ).rejects.toThrow('SYSTEM_EMAIL_EFFECT_NOT_FOUND');
    await expect(f.store.reserve(purpose, '', 0, fingerprint)).rejects.toThrow(
      'SYSTEM_EMAIL_INVALID_RESERVATION',
    );
    await expect(
      f.store.reserve(purpose, sourceId, -1, fingerprint),
    ).rejects.toThrow('SYSTEM_EMAIL_INVALID_RESERVATION');
    await expect(
      f.store.reserve(purpose, sourceId, 0, 'raw-code'),
    ).rejects.toThrow('SYSTEM_EMAIL_INVALID_RESERVATION');
    await expect(
      f.store.recordProviderReference(f.current().id, ''),
    ).rejects.toThrow('SYSTEM_EMAIL_INVALID_REFERENCE');
  });

  it('classifies only the exact issuance unique constraint as replay', () => {
    for (const error of [
      null,
      1,
      {},
      { code: 'P2002' },
      { code: 'P2002', meta: null },
      { code: 'P2002', meta: {} },
      { code: 'P2002', meta: { target: ['id'] } },
    ])
      expect(isIssuanceDuplicate(error)).toBe(false);
    expect(isIssuanceDuplicate(duplicate)).toBe(true);
    expect(
      isIssuanceDuplicate({
        code: 'P2002',
        meta: { target: 'system_email_issuances_key' },
      }),
    ).toBe(true);
  });
});
