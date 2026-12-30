import { Prisma } from '@prisma/client';
import {
  PROVIDER_CALL_TIMEOUT_MS,
  callAdapterOnce,
  claimDispatch,
  recordDispatchOutcome,
  releaseUndispatched,
} from './provider-intent-dispatch.helper';

const row = {
  id: 'pi1',
  tenant_id: 't1',
  organization_id: 's1',
  effect_id: 'eff1',
  reserved_amount: new Prisma.Decimal('10'),
  currency: 'KES',
} as never;
const scopeWhere = { id: 'pi1', tenant_id: 't1', organization_id: 's1' };

function prismaWith(tx: Record<string, unknown>) {
  return {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    ...(tx as object),
  } as never;
}
const intents = (count: number) => ({
  updateMany: jest.fn().mockResolvedValue({ count }),
});
const audit = () => ({ create: jest.fn().mockResolvedValue({}) });

describe('claimDispatch / releaseUndispatched', () => {
  it('claims only a never-dispatched reservation by compare-and-set and audits the indeterminate state', async () => {
    const tx = { provider_intents: intents(1), audit_logs: audit() };
    await expect(claimDispatch(prismaWith(tx), row, 'actor')).resolves.toBe(
      true,
    );
    expect(tx.provider_intents.updateMany.mock.calls[0][0].where).toEqual({
      ...scopeWhere,
      state: 'reserved',
      dispatched_at: null,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'payment.intent.indeterminate',
      school_id: 's1',
      user_id: 'actor',
    });
  });

  it('a lost claim returns false without auditing', async () => {
    const tx = { provider_intents: intents(0), audit_logs: audit() };
    await expect(claimDispatch(prismaWith(tx), row, 'actor')).resolves.toBe(
      false,
    );
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('releases only a never-dispatched reservation and records why', async () => {
    const tx = { provider_intents: intents(1), audit_logs: audit() };
    await releaseUndispatched(prismaWith(tx), row, 'actor');
    expect(tx.provider_intents.updateMany.mock.calls[0][0]).toMatchObject({
      where: { ...scopeWhere, state: 'reserved', dispatched_at: null },
      data: { state: 'failed' },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'payment.intent.failed',
      error_message: 'authority_revoked_before_dispatch',
    });
  });

  it('releasing an already dispatched reservation changes and audits nothing', async () => {
    const tx = { provider_intents: intents(0), audit_logs: audit() };
    await releaseUndispatched(prismaWith(tx), row, 'actor');
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('callAdapterOnce', () => {
  const admission = {} as never;

  it('passes server-derived fields and returns the adapter outcome', async () => {
    const initiate = jest
      .fn()
      .mockResolvedValue({ kind: 'accepted', provider_reference: 'r1' });
    await expect(
      callAdapterOnce({ initiate } as never, admission, row),
    ).resolves.toEqual({ kind: 'accepted', provider_reference: 'r1' });
    expect(initiate).toHaveBeenCalledWith({
      admission,
      effect_id: 'eff1',
      amount: '10.00',
      currency: 'KES',
    });
  });

  it('a thrown adapter error is an unknown outcome', async () => {
    const initiate = jest.fn().mockRejectedValue(new Error('net'));
    await expect(
      callAdapterOnce({ initiate } as never, admission, row),
    ).resolves.toEqual({ kind: 'unknown' });
  });

  it('an adapter that never answers times out as unknown', async () => {
    jest.useFakeTimers();
    try {
      const pending = callAdapterOnce(
        { initiate: () => new Promise(() => undefined) } as never,
        admission,
        row,
      );
      await jest.advanceTimersByTimeAsync(PROVIDER_CALL_TIMEOUT_MS + 1);
      await expect(pending).resolves.toEqual({ kind: 'unknown' });
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('recordDispatchOutcome', () => {
  it('accepted only binds the provider reference to a non-failed intent', async () => {
    const tx = { provider_intents: intents(1) };
    await recordDispatchOutcome(prismaWith(tx), row, 'actor', {
      kind: 'accepted',
      provider_reference: 'r1',
    } as never);
    expect(tx.provider_intents.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        ...scopeWhere,
        provider_reference: null,
        state: { not: 'failed' },
      },
      data: { provider_reference: 'r1' },
    });
  });

  it('unknown changes nothing', async () => {
    const tx = { provider_intents: intents(1) };
    const p = prismaWith(tx);
    await recordDispatchOutcome(p, row, 'actor', { kind: 'unknown' } as never);
    expect(tx.provider_intents.updateMany).not.toHaveBeenCalled();
    expect((p as any).$transaction).not.toHaveBeenCalled();
  });

  it('rejected_no_effect fails an intent no evidence has settled and audits it', async () => {
    const tx = {
      provider_evidence: { count: jest.fn().mockResolvedValue(0) },
      provider_intents: intents(1),
      audit_logs: audit(),
    };
    await recordDispatchOutcome(prismaWith(tx), row, 'actor', {
      kind: 'rejected_no_effect',
    } as never);
    expect(tx.provider_evidence.count.mock.calls[0][0].where).toMatchObject({
      provider_intent_id: 'pi1',
      kind: 'succeeded',
      tenant_id: 't1',
      organization_id: 's1',
    });
    expect(tx.provider_intents.updateMany.mock.calls[0][0]).toMatchObject({
      where: { ...scopeWhere, state: 'indeterminate', evidence_conflict: null },
      data: { state: 'failed' },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'payment.intent.failed',
      error_message: 'provider_rejected_no_effect',
    });
  });

  it('a recorded success contradicts "no effect": the intent is flagged, not released', async () => {
    const tx = {
      provider_evidence: { count: jest.fn().mockResolvedValue(1) },
      provider_intents: intents(1),
      audit_logs: audit(),
    };
    await recordDispatchOutcome(prismaWith(tx), row, 'actor', {
      kind: 'rejected_no_effect',
    } as never);
    expect(tx.provider_intents.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.provider_intents.updateMany.mock.calls[0][0]).toMatchObject({
      where: { ...scopeWhere, state: 'indeterminate' },
      data: { evidence_conflict: 'contradictory_evidence' },
    });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('does not audit when the failure claim is lost', async () => {
    const tx = {
      provider_evidence: { count: jest.fn().mockResolvedValue(0) },
      provider_intents: intents(0),
      audit_logs: audit(),
    };
    await recordDispatchOutcome(prismaWith(tx), row, 'actor', {
      kind: 'rejected_no_effect',
    } as never);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
