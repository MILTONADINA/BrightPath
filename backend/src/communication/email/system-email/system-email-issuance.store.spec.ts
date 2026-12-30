import { SystemEmailIssuanceStore } from './system-email-issuance.store';
import { SystemEmailBudgetExceededError } from './system-email-budget.helper';
import {
  isIssuanceDuplicate,
  SYSTEM_EMAIL_CLASS,
  SYSTEM_EMAIL_PURPOSES,
  type SystemEmailEffect,
  type SystemEmailReservation,
  type SystemEmailTransaction,
} from './system-email-issuance.types';

const sourceId = '00000000-0000-4000-8000-000000000001';
const fingerprint = 'a'.repeat(64);
const recipientKey = 'c'.repeat(64);
const purpose = 'PASSWORD_RECOVERY_LINK' as const;
const duplicate = {
  code: 'P2002',
  meta: { target: ['purpose', 'source_id', 'generation'] },
};
const key = { purpose, source_id: sourceId, generation: 0 };
const WINDOW_SECONDS = 3600;
const T0 = new Date('2026-11-22T10:00:00.000Z');

function request(
  over: Partial<Omit<SystemEmailReservation, 'budget'>> & {
    budget?: Partial<SystemEmailReservation['budget']>;
  } = {},
): SystemEmailReservation {
  return {
    purpose: over.purpose ?? purpose,
    sourceId: over.sourceId ?? sourceId,
    generation: over.generation ?? 0,
    fingerprint: over.fingerprint ?? fingerprint,
    budget: {
      recipientKey: over.budget?.recipientKey ?? recipientKey,
      ceiling: over.budget?.ceiling ?? 5,
      windowSeconds: over.budget?.windowSeconds ?? WINDOW_SECONDS,
    },
  };
}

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
  let clock = T0;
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
  // The durable counter models the one atomic charge statement: insert the
  // window's first unit or bump the row only while it is under the ceiling.
  // Atomicity across connections is the statement's, proven on PGlite; here it
  // models one connection whose increments are undone by a rollback.
  const counters = new Map<string, number>();
  const charge = jest.fn();
  const applyCharge = (
    values: unknown[],
  ): { rows: Array<{ charged_count: number }>; key?: string } => {
    const [scopeClass, chargedPurpose, keyed, windowStart, ceiling] =
      values as [string, string, string, Date, number];
    if (scopeClass !== SYSTEM_EMAIL_CLASS) return { rows: [] };
    const rowKey = `${chargedPurpose}|${keyed}|${windowStart.toISOString()}`;
    const charged = counters.get(rowKey) ?? 0;
    if (charged >= ceiling) return { rows: [] };
    counters.set(rowKey, charged + 1);
    return { rows: [{ charged_count: charged + 1 }], key: rowKey };
  };
  const transaction = jest.fn(
    async <T>(
      work: (client: SystemEmailTransaction) => Promise<T>,
    ): Promise<T> => {
      const snapshot = { ...row };
      // A rollback undoes this transaction's own increments, never a neighbour's.
      const undo: string[] = [];
      const client = {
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
        $queryRaw: async (
          _strings: TemplateStringsArray,
          ...values: unknown[]
        ) => {
          charge(_strings, ...values);
          const applied = applyCharge(values);
          if (applied.key) undo.push(applied.key);
          return applied.rows;
        },
      } as SystemEmailTransaction;
      try {
        return await work(client);
      } catch (error) {
        row = snapshot;
        for (const undone of undo)
          counters.set(undone, Math.max(0, (counters.get(undone) ?? 1) - 1));
        throw error;
      }
    },
  );
  return {
    store: new SystemEmailIssuanceStore(
      { $transaction: transaction },
      () => clock,
    ),
    transaction,
    createIssuance,
    findIssuance,
    createEffect,
    findEffect,
    updateEffect,
    audit,
    charge,
    counters,
    advance: (ms: number) => {
      clock = new Date(clock.getTime() + ms);
    },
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
      await f.store.reserve(request({ purpose: entry }));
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
    expect((await f.store.reserve(request())).state).toBe('INDETERMINATE');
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
      f.store.reserve(request({ fingerprint: 'b'.repeat(64) })),
    ).rejects.toThrow('SYSTEM_EMAIL_FINGERPRINT_MISMATCH');
    expect(f.findEffect).not.toHaveBeenCalled();
  });

  it.each([null, { scope_class: 'CONTROL_PLANE' }])(
    'does not reuse a missing or foreign issuance %s',
    async (issuance) => {
      const f = fixture();
      f.createIssuance.mockRejectedValue(duplicate);
      f.findIssuance.mockResolvedValue(issuance);
      await expect(f.store.reserve(request())).rejects.toEqual(duplicate);
    },
  );

  it('does not swallow an unrelated uniqueness failure or a missing effect', async () => {
    const f = fixture();
    const unrelated = { code: 'P2002', meta: { target: ['id'] } };
    f.createIssuance
      .mockRejectedValueOnce(unrelated)
      .mockRejectedValueOnce(duplicate);
    await expect(f.store.reserve(request())).rejects.toEqual(unrelated);
    expect(f.findIssuance).not.toHaveBeenCalled();
    f.findEffect.mockResolvedValue(null);
    await expect(f.store.reserve(request())).rejects.toEqual(duplicate);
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
          ? f.store.reserve(request())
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
    await expect(f.store.reserve(request({ sourceId: '' }))).rejects.toThrow(
      'SYSTEM_EMAIL_INVALID_RESERVATION',
    );
    await expect(f.store.reserve(request({ generation: -1 }))).rejects.toThrow(
      'SYSTEM_EMAIL_INVALID_RESERVATION',
    );
    await expect(
      f.store.reserve(request({ fingerprint: 'raw-code' })),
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

describe('SystemEmailIssuanceStore slice C4 budgets', () => {
  it('charges one unit per new issuance inside the reservation transaction', async () => {
    const f = fixture();
    await f.store.reserve(request());
    expect(f.transaction).toHaveBeenCalledTimes(1);
    expect(f.charge).toHaveBeenCalledTimes(1);
    expect(f.charge.mock.calls[0]).toEqual([
      expect.any(Array),
      SYSTEM_EMAIL_CLASS,
      purpose,
      recipientKey,
      new Date('2026-11-22T10:00:00.000Z'),
      5,
    ]);
    expect([...f.counters.values()]).toEqual([1]);
    // The charge precedes the effect, so a refused charge leaves no effect.
    expect(f.charge.mock.invocationCallOrder[0]).toBeLessThan(
      f.createEffect.mock.invocationCallOrder[0],
    );
  });

  it('charges nothing on an exact retry of the retained issuance', async () => {
    const f = fixture();
    await f.store.reserve(request());
    f.createIssuance.mockRejectedValue(duplicate);
    await expect(f.store.reserve(request())).resolves.toMatchObject({
      state: 'RESERVED',
    });
    expect(f.charge).toHaveBeenCalledTimes(1);
    expect([...f.counters.values()]).toEqual([1]);
  });

  it('denies over the ceiling and leaves no issuance, effect or audit row', async () => {
    const f = fixture();
    for (let generation = 0; generation < 2; generation += 1)
      await f.store.reserve(request({ generation, budget: { ceiling: 2 } }));
    await expect(
      f.store.reserve(request({ generation: 2, budget: { ceiling: 2 } })),
    ).rejects.toBeInstanceOf(SystemEmailBudgetExceededError);
    expect(f.createIssuance).toHaveBeenCalledTimes(3);
    expect(f.createEffect).toHaveBeenCalledTimes(2);
    expect(f.audit).toHaveBeenCalledTimes(2);
    expect([...f.counters.values()]).toEqual([2]);
  });

  it('admits again once the window rolls over', async () => {
    const f = fixture();
    await f.store.reserve(request({ generation: 0, budget: { ceiling: 1 } }));
    await expect(
      f.store.reserve(request({ generation: 1, budget: { ceiling: 1 } })),
    ).rejects.toBeInstanceOf(SystemEmailBudgetExceededError);
    f.advance(WINDOW_SECONDS * 1000);
    await f.store.reserve(request({ generation: 2, budget: { ceiling: 1 } }));
    expect([...f.counters.values()]).toEqual([1, 1]);
    expect(f.charge.mock.calls.map((call) => call[4])).toEqual([
      new Date('2026-11-22T10:00:00.000Z'),
      new Date('2026-11-22T10:00:00.000Z'),
      new Date('2026-11-22T11:00:00.000Z'),
    ]);
  });

  it('concurrent reservations cannot overspend the per-purpose ceiling', async () => {
    const f = fixture();
    const outcomes = await Promise.allSettled(
      Array.from({ length: 6 }, (_, generation) =>
        f.store.reserve(request({ generation, budget: { ceiling: 3 } })),
      ),
    );
    const admitted = outcomes.filter(
      (outcome) => outcome.status === 'fulfilled',
    );
    const denied = outcomes.filter(
      (outcome): outcome is PromiseRejectedResult =>
        outcome.status === 'rejected',
    );
    expect(admitted).toHaveLength(3);
    expect(denied).toHaveLength(3);
    for (const outcome of denied)
      expect(outcome.reason).toBeInstanceOf(SystemEmailBudgetExceededError);
    expect([...f.counters.values()]).toEqual([3]);
    expect(f.createEffect).toHaveBeenCalledTimes(3);
  });

  it.each([
    { budget: { recipientKey: 'identity@example.test' } },
    { budget: { ceiling: 0 } },
    { budget: { ceiling: 1_000_001 } },
    { budget: { windowSeconds: 0 } },
    { budget: { windowSeconds: 604_801 } },
  ])('refuses an inadmissible budget %j', async (change) => {
    const f = fixture();
    await expect(
      f.store.reserve(request(change as Parameters<typeof request>[0])),
    ).rejects.toThrow('SYSTEM_EMAIL_INVALID_BUDGET');
    expect(f.transaction).not.toHaveBeenCalled();
    expect(f.charge).not.toHaveBeenCalled();
  });
});

describe('SystemEmailIssuanceStore slice C4 denial audit', () => {
  it('records an effect-less DENIED row with a keyed recipient and reason only', async () => {
    const f = fixture();
    await f.store.auditDenied({
      purpose,
      reason: 'BUDGET_EXCEEDED',
      recipientKey,
    });
    expect(f.audit).toHaveBeenCalledTimes(1);
    const data = f.audit.mock.calls[0][0].data;
    expect(data).toEqual({
      scope_class: SYSTEM_EMAIL_CLASS,
      purpose,
      issuance_id: null,
      effect_id: null,
      state: null,
      event: 'DENIED',
      reason_code: 'BUDGET_EXCEEDED',
      recipient_key: recipientKey,
      service_principal: 'system-email-store',
      catalogue_version: 'ESE-slice-C4-v1',
    });
    expect(JSON.stringify(f.audit.mock.calls)).not.toMatch(/@|https?:/);
  });

  it('records a denial without a resolved recipient as a null key', async () => {
    const f = fixture();
    await f.store.auditDenied({ purpose, reason: 'RESOLVER_UNAVAILABLE' });
    expect(f.audit.mock.calls[0][0].data).toMatchObject({
      event: 'DENIED',
      reason_code: 'RESOLVER_UNAVAILABLE',
      recipient_key: null,
      issuance_id: null,
      effect_id: null,
    });
  });

  it('records a malformed denial under an opaque reason, never its input', async () => {
    const f = fixture();
    await f.store.auditDenied({
      purpose,
      reason: 'BUDGET_EXCEEDED',
      recipientKey: 'person@example.test',
    });
    expect(f.audit.mock.calls[0][0].data).toMatchObject({
      reason_code: 'INVALID_CONTEXT',
      recipient_key: null,
    });
    expect(JSON.stringify(f.audit.mock.calls)).not.toContain(
      'person@example.test',
    );
  });

  it('never writes a DENIED row for a purpose outside the catalogue', async () => {
    const f = fixture();
    await f.store.auditDenied({
      purpose: 'GENERAL_SYSTEM',
      reason: 'INVALID_CONTEXT',
    } as never);
    expect(f.audit).not.toHaveBeenCalled();
  });
});
