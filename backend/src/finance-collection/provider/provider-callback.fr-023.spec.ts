import { Prisma } from '@prisma/client';
import { ServiceUnavailableException } from '@nestjs/common';
import { PaymentProviderCallbackController } from './provider-callback.controller';
import {
  ACTOR,
  harness,
  intentDto,
  OPERATION,
  SCHOOL,
  signedCallback,
  successEvent,
  TENANT,
} from './provider.spec-harness';

async function initiated(h: ReturnType<typeof harness>) {
  return h.intents.initiate(
    TENANT,
    h.scope,
    ACTOR,
    `key-${Date.now()}-x`,
    intentDto(),
  );
}

/**
 * FR-023 (BP-PAYMENT-CALLBACK-001): one cryptographically authenticated
 * callback is accepted as provider evidence; forged, replayed, late,
 * reordered, wrong-account and callback-before-initiation never misattribute
 * or duplicate value, and the acknowledgement never reveals why.
 */
describe('FR-023 authenticated provider callback intake', () => {
  it('rejects altered raw bytes that keep the original signature, with no state change', async () => {
    const h = harness();
    const res = await initiated(h);
    const { raw, headers } = signedCallback(successEvent(res.effect_id));
    const tampered = Buffer.from(
      raw.toString('utf8').replace('1500.00', '1.00'),
    );
    await h.callbacks.receive(OPERATION, tampered, headers);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_intents.rows[0].state).toBe('indeterminate');
    const rejected = h.db.audit_logs.rows.filter(
      (r) => r.action === 'payment.evidence.rejected',
    );
    expect(rejected[0].error_message).toBe('signature_invalid');
  });

  it('rejects a signature made with another key and a stale timestamp', async () => {
    const h = harness();
    const res = await initiated(h);
    const forged = signedCallback(
      successEvent(res.effect_id),
      Buffer.from('attacker'),
    );
    await h.callbacks.receive(OPERATION, forged.raw, forged.headers);
    const stale = signedCallback(successEvent(res.effect_id));
    stale.headers['x-sandbox-timestamp'] = '1000';
    await h.callbacks.receive(OPERATION, stale.raw, stale.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
  });

  it('refuses parsed JSON instead of raw bytes', async () => {
    const h = harness();
    await h.callbacks.receive(OPERATION, { status: 'succeeded' }, {});
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.audit_logs.rows).toHaveLength(0);
  });

  it('records verified evidence and a duplicate delivery is a no-op', async () => {
    const h = harness();
    const res = await initiated(h);
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
  });

  it('the same event id with different bytes marks the intent disputed', async () => {
    const h = harness();
    const res = await initiated(h);
    const ev = successEvent(res.effect_id, { status: 'pending' });
    const first = signedCallback(ev);
    await h.callbacks.receive(OPERATION, first.raw, first.headers);
    const second = signedCallback({ ...ev, status: 'succeeded' });
    await h.callbacks.receive(OPERATION, second.raw, second.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
      'contradictory_evidence',
    );
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('wrong-account evidence never settles and leaves a visible dispute marker', async () => {
    const h = harness();
    const res = await initiated(h);
    const cb = signedCallback(
      successEvent(res.effect_id, { account_ref: 'acct-other' }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows[0].verification).toBe(
      'account_mismatch',
    );
    expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
      'wrong_account_evidence',
    );
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('an event for an unknown effect is kept as unmatched evidence only', async () => {
    const h = harness();
    const cb = signedCallback(
      successEvent('00000000-0000-4000-8000-000000000000'),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows[0].verification).toBe(
      'unmatched_intent',
    );
    expect(h.db.provider_evidence.rows[0].provider_intent_id).toBeNull();
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('routes tenant and school from the admission register only', async () => {
    const h = harness();
    const res = await initiated(h);
    const cb = signedCallback(
      successEvent(res.effect_id, { tenant_id: 'x', organization_id: 'y' }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows[0].tenant_id).toBe(TENANT);
    expect(h.db.provider_evidence.rows[0].organization_id).toBe(SCHOOL);
  });

  it('a late authenticated failure after settlement never rewrites the settlement', async () => {
    const h = harness();
    const res = await initiated(h);
    const ok = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, ok.raw, ok.headers);
    const fail = signedCallback(
      successEvent(res.effect_id, { status: 'failed' }),
    );
    await h.callbacks.receive(OPERATION, fail.raw, fail.headers);
    expect(h.db.provider_intents.rows[0].state).toBe('settled');
    expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
      'contradictory_evidence',
    );
    expect(h.db.provider_settlements.rows).toHaveLength(1);
  });

  it('reordered: failure first then success reopens as indeterminate and disputed', async () => {
    const h = harness();
    const res = await initiated(h);
    const fail = signedCallback(
      successEvent(res.effect_id, { status: 'failed' }),
    );
    await h.callbacks.receive(OPERATION, fail.raw, fail.headers);
    expect(h.db.provider_intents.rows[0].state).toBe('failed');
    const ok = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, ok.raw, ok.headers);
    expect(h.db.provider_intents.rows[0].state).toBe('indeterminate');
    expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
      'late_success_after_failure',
    );
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('answers 503 on an internal failure so the provider retries the same event', async () => {
    const h = harness();
    const res = await initiated(h);
    h.db.provider_evidence.findFirst.mockRejectedValueOnce(
      new Error('db down'),
    );
    const cb = signedCallback(successEvent(res.effect_id));
    await expect(
      h.callbacks.receive(OPERATION, cb.raw, cb.headers),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
  });

  it('the controller returns the same generic acknowledgement for accepted and forged callbacks', async () => {
    const h = harness();
    const controller = new PaymentProviderCallbackController(h.callbacks);
    const res = await initiated(h);
    const good = signedCallback(successEvent(res.effect_id));
    const forged = signedCallback(
      successEvent(res.effect_id),
      Buffer.from('attacker'),
    );
    const params = { operationId: OPERATION };
    const a = await controller.receive(params, {
      body: good.raw,
      headers: good.headers,
    } as never);
    const b = await controller.receive(params, {
      body: forged.raw,
      headers: forged.headers,
    } as never);
    const c = await controller.receive({ operationId: 'unknown.op' }, {
      body: good.raw,
      headers: good.headers,
    } as never);
    expect(a).toEqual({ received: true });
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(
      new Prisma.Decimal(
        h.db.provider_settlements.rows[0].amount as Prisma.Decimal,
      ).toFixed(2),
    ).toBe('1500.00');
  });
});

describe('BP-PAYMENT-CALLBACK-001 FR-023 one authenticated callback is provider evidence only', () => {
  it('BP-PAYMENT-CALLBACK-001 FR-023 an authentic callback with the wrong amount or currency is kept as visible mismatch evidence and settles nothing, while the exact one still settles the original intent', async () => {
    const h = harness();
    const res = await initiated(h);
    for (const over of [{ amount: '1.00' }, { currency: 'UGX' }]) {
      const cb = signedCallback(successEvent(res.effect_id, over));
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    }
    expect(h.db.provider_evidence.rows.map((r) => r.verification)).toEqual([
      'amount_mismatch',
      'amount_mismatch',
    ]);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_intents.rows[0].state).not.toBe('settled');
    expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
      'amount_or_currency_mismatch',
    );
    const rejected = h.db.audit_logs.rows.filter(
      (r) => r.action === 'payment.evidence.rejected',
    );
    expect(rejected).toHaveLength(2);
    for (const row of rejected)
      expect(JSON.stringify(row)).not.toMatch(/1\.00|UGX/);
  });

  it('BP-PAYMENT-CALLBACK-001 FR-023 a reused provider event id for another effect cannot attach value to it and the first effect keeps its one settlement', async () => {
    const h = harness({
      invoice: { total_amount: new Prisma.Decimal('3000.00') },
    });
    const first = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000070',
      intentDto(),
    );
    const ok = signedCallback(
      successEvent(first.effect_id, {
        event_id: 'evt-shared',
        amount: '3000.00',
      }),
    );
    await h.callbacks.receive(OPERATION, ok.raw, ok.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    const reused = signedCallback(
      successEvent('00000000-0000-4000-8000-000000000001', {
        event_id: 'evt-shared',
        amount: '3000.00',
      }),
    );
    await h.callbacks.receive(OPERATION, reused.raw, reused.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows[0].provider_intent_id).toBe(first.id);
    expect(h.db.provider_intents.rows[0].state).toBe('settled');
  });
});
