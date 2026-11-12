import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../../audit/audit.service';
import { SaasRenewalService } from './saas-renewal.service';
import { SaasCollectionService } from './saas-collection.service';
import { makeTx, SUB_ID } from './saas-lifecycle-fixture.spec-helper';

const actor = { userId: 'op-1', kind: 'operator' as const };

async function pendingIntent() {
  const f = makeTx();
  const p = f.prisma as unknown as PrismaService;
  const a = f.audit as unknown as AuditService;
  const r = await new SaasRenewalService(p, a).renew(
    SUB_ID,
    {
      intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      base_version: 3,
      term_no: 1,
      starts_at: '2027-01-31T00:00:00.000Z',
      ends_at: '2027-02-28T00:00:00.000Z',
      plan_version_id: 'plan-v1',
      price_version_id: 'price-v1',
      currency: 'KES',
      amount: '1500.00',
      method: 'provider',
    },
    actor,
  );
  return { f, r, svc: new SaasCollectionService(p, a) };
}

/** FR-012: a pending provider effect stays reconcilable to its own outcome. */
describe('FR-012 collection intent reconciliation', () => {
  it('FR-012 wrong effect callback is rejected', async () => {
    const { r, svc } = await pendingIntent();
    await expect(
      svc.reconcile(
        SUB_ID,
        r.collection_intent.id,
        {
          effect_id: '99999999-9999-4999-8999-999999999999',
          outcome: 'settled',
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.EFFECT_MISMATCH' });
  });

  it('FR-012 duplicate callback converges', async () => {
    const { r, svc } = await pendingIntent();
    const cb = {
      effect_id: r.collection_intent.effect_id,
      outcome: 'indeterminate' as const,
    };
    await svc.reconcile(SUB_ID, r.collection_intent.id, cb, actor);
    const again = await svc.reconcile(
      SUB_ID,
      r.collection_intent.id,
      cb,
      actor,
    );
    expect(again.converged).toBe(true);
  });

  it('FR-012 a settlement after cancellation is recorded but does not extend service', async () => {
    const { f, r, svc } = await pendingIntent();
    f.state.sub = {
      ...f.state.sub,
      status: 'cancelled',
      cancel_at_period_end: true,
    };
    const out = await svc.reconcile(
      SUB_ID,
      r.collection_intent.id,
      {
        effect_id: r.collection_intent.effect_id,
        outcome: 'settled',
        evidence_ref: 'psp-ref',
        settled_amount: '1500',
        currency: 'KES',
      },
      actor,
    );
    expect(out.collection_intent.status).toBe('settled');
    expect(f.state.sub.current_period_end).toEqual(
      new Date('2027-01-31T00:00:00Z'),
    );
  });

  it('FR-012 a settlement with a different amount is refused (exact money)', async () => {
    const { r, svc } = await pendingIntent();
    await expect(
      svc.reconcile(
        SUB_ID,
        r.collection_intent.id,
        {
          effect_id: r.collection_intent.effect_id,
          outcome: 'settled',
          evidence_ref: 'psp-ref',
          settled_amount: '1499.99',
          currency: 'KES',
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TRANSITION_REFUSED' });
  });
});
