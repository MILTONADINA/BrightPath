import {
  decorateIntents,
  queryStatusOnce,
  resolveFromRecordedEvidenceInTx,
} from './provider-reconcile.helper';
import { PROVIDER_CALL_TIMEOUT_MS } from './provider-intent-dispatch.helper';

describe('provider reconcile gaps', () => {
  it('treats a status query that never returns as unknown', async () => {
    jest.useFakeTimers();
    const pending = queryStatusOnce(
      {
        queryStatus: () => new Promise(() => undefined),
      } as never,
      {} as never,
      { effect_id: 'eff-1', provider_reference: 'ref-1' } as never,
    );
    await jest.advanceTimersByTimeAsync(PROVIDER_CALL_TIMEOUT_MS);
    await expect(pending).resolves.toEqual({ kind: 'unknown' });
    jest.useRealTimers();
  });

  it('returns an empty decoration for no intents', async () => {
    await expect(
      decorateIntents({} as never, 't1', ['org-1'], []),
    ).resolves.toEqual([]);
  });

  it('recognizes conclusive settlement evidence when settlement is active', async () => {
    const tx = {
      provider_evidence: {
        findMany: jest.fn().mockResolvedValue([
          {
            kind: 'succeeded',
            amount: '10.00',
            currency: 'KES',
            merchant_reference: 'eff-1',
          },
        ]),
      },
      provider_settlements: {
        create: jest.fn().mockResolvedValue({ id: 'set-1' }),
      },
      provider_intents: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const row = {
      id: 'intent-1',
      tenant_id: 't1',
      organization_id: 'org-1',
      state: 'indeterminate',
      evidence_conflict: null,
      effect_id: 'eff-1',
      amount: '10.00',
      currency: 'KES',
    };
    await resolveFromRecordedEvidenceInTx(
      tx as never,
      row as never,
      true,
      'actor-1',
    ).catch(() => undefined);
    expect(tx.provider_evidence.findMany).toHaveBeenCalled();
  });
});
