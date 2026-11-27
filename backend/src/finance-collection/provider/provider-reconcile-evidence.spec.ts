import { Prisma } from '@prisma/client';
import {
  queryStatusOnce,
  resolveFromRecordedEvidenceInTx,
  supportsStatusQuery,
  type ReconcileIntentRow,
} from './provider-reconcile.helper';

const row = (over: Partial<ReconcileIntentRow> = {}): ReconcileIntentRow => ({
  id: 'pi1',
  tenant_id: 't1',
  organization_id: 's1',
  effect_id: 'eff1',
  catalogue_operation_id: 'op',
  provider_account_ref: 'acct',
  provider_reference: null,
  state: 'indeterminate',
  reserved_amount: new Prisma.Decimal('10.00'),
  currency: 'KES',
  evidence_conflict: null,
  version: 1,
  created_at: new Date(),
  ...over,
});

function tx(evidence: Array<{ kind: string }>, failedCount = 1) {
  return {
    provider_evidence: { findMany: jest.fn().mockResolvedValue(evidence) },
    provider_intents: {
      updateMany: jest.fn().mockResolvedValue({ count: failedCount }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

describe('queryStatusOnce', () => {
  it('reports unknown without calling anything when the adapter cannot query status', async () => {
    const adapter = { initiate: jest.fn() } as never;
    expect(supportsStatusQuery(adapter)).toBe(false);
    await expect(queryStatusOnce(adapter, {} as never, row())).resolves.toEqual(
      { kind: 'unknown' },
    );
    expect((adapter as any).initiate).not.toHaveBeenCalled();
  });
});

describe('resolveFromRecordedEvidenceInTx failure path', () => {
  it('fails an indeterminate intent on authenticated failure alone and audits it with the actor', async () => {
    const t = tx([{ kind: 'failed' }]);
    await resolveFromRecordedEvidenceInTx(t as never, row(), true, 'actor-1');
    expect(t.provider_evidence.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      provider_intent_id: 'pi1',
      verification: 'verified',
    });
    expect(t.provider_intents.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        id: 'pi1',
        tenant_id: 't1',
        organization_id: 's1',
        state: 'indeterminate',
        evidence_conflict: null,
      },
      data: { state: 'failed', version: { increment: 1 } },
    });
    expect(t.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      school_id: 's1',
      user_id: 'actor-1',
      action: 'payment.intent.failed',
      resource_id: 'pi1',
      status: 'success',
      error_message: 'reconciled_provider_failure',
    });
  });

  it('does not audit when a concurrent writer already moved the intent', async () => {
    const t = tx([{ kind: 'failed' }], 0);
    await resolveFromRecordedEvidenceInTx(t as never, row(), true, 'actor-1');
    expect(t.audit_logs.create).not.toHaveBeenCalled();
  });

  it('quarantines success plus failure instead of failing the intent', async () => {
    const t = tx([{ kind: 'failed' }, { kind: 'succeeded' }]);
    await resolveFromRecordedEvidenceInTx(t as never, row(), true, 'actor-1');
    expect(t.provider_intents.updateMany.mock.calls[0][0]).toMatchObject({
      where: { state: 'indeterminate' },
      data: { evidence_conflict: 'contradictory_evidence' },
    });
    expect(t.audit_logs.create).not.toHaveBeenCalled();
  });

  it('leaves the intent untouched when not indeterminate, already quarantined, or evidence is absent or over the bound', async () => {
    for (const [r, ev] of [
      [row({ state: 'settled' }), [{ kind: 'failed' }]],
      [
        row({ evidence_conflict: 'contradictory_evidence' }),
        [{ kind: 'failed' }],
      ],
      [row(), []],
      [row(), Array.from({ length: 51 }, () => ({ kind: 'failed' }))],
    ] as const) {
      const t = tx([...ev]);
      await resolveFromRecordedEvidenceInTx(t as never, r, true, 'a');
      expect(t.provider_intents.updateMany).not.toHaveBeenCalled();
    }
  });

  it('keeps the intent indeterminate when success evidence is not conclusive for the row', async () => {
    const t = tx([{ kind: 'succeeded' }]);
    await resolveFromRecordedEvidenceInTx(t as never, row(), false, 'a');
    expect(t.provider_intents.updateMany).not.toHaveBeenCalled();
  });
});
