import {
  ACTOR,
  admission,
  harness,
  intentDto,
  OPERATION,
  signedCallback,
  successEvent,
  TENANT,
} from './provider.spec-harness';

/**
 * US-19.7: accept authenticated provider callbacks as evidence and recognize
 * settlement. Independent test: alter raw callback bytes while keeping the
 * signature -> rejected with no state change; deliver a valid callback before
 * the initiation response -> the original reserved intent settles once.
 */
describe('US-19.7 authenticated callbacks as evidence; settlement recognized once', () => {
  it('altered bytes with a kept signature are rejected with no state change', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000060',
      intentDto(),
    );
    const before = JSON.stringify(h.db.provider_intents.rows);
    const { raw, headers } = signedCallback(successEvent(res.effect_id));
    const altered = Buffer.concat([raw, Buffer.from(' ')]);
    await h.callbacks.receive(OPERATION, altered, headers);
    expect(JSON.stringify(h.db.provider_intents.rows)).toBe(before);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('a valid callback before the initiation response settles the original intent once', async () => {
    const ctx = {} as { h: ReturnType<typeof harness> };
    const h = (ctx.h = harness({
      script: async (req) => {
        const cb = signedCallback(successEvent(req.effect_id));
        await ctx.h.callbacks.receive(OPERATION, cb.raw, cb.headers);
        return { kind: 'accepted', provider_reference: 'prov-ref-1' };
      },
    }));
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000061',
      intentDto(),
    );
    expect(res.state).toBe('settled');
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows[0].provider_intent_id).toBe(res.id);
    expect(h.db.provider_intents.rows[0].provider_reference).toBe('prov-ref-1');
  });

  it('a callback replayed after a timeout still settles only the original intent once', async () => {
    const h = harness({ script: () => Promise.reject(new Error('timeout')) });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000062',
      intentDto(),
    );
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect((await h.intents.read(TENANT, h.scope, res.id)).state).toBe(
      'settled',
    );
  });

  it('a callback addressed to another admitted operation never settles this intent', async () => {
    const other = admission({
      catalogue_operation_id: 'sandbox.ke.collect.v2',
      merchant_account_ref: 'acct-sandbox-002',
    });
    const h = harness({ register: [admission(), other] });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000063',
      intentDto(),
    );
    const cb = signedCallback(
      successEvent(res.effect_id, { account_ref: 'acct-sandbox-002' }),
    );
    await h.callbacks.receive('sandbox.ke.collect.v2', cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows[0].verification).toBe(
      'unmatched_intent',
    );
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('a pending status is evidence, never settlement', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000064',
      intentDto(),
    );
    const cb = signedCallback(
      successEvent(res.effect_id, { status: 'pending' }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(
      h.db.audit_logs.rows.some(
        (r) => r.action === 'payment.evidence.accepted',
      ),
    ).toBe(true);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });
});

describe('BP-PAYMENT-CALLBACK-001 BP-PAYMENT-SETTLE-001 US-19.7 callbacks are evidence and settlement is recognized once', () => {
  it('BP-PAYMENT-CALLBACK-001 BP-PAYMENT-SETTLE-001 US-19.7 a pending callback, the authentic success, a provider replay and a late pending leave exactly one settlement of the reserved amount', async () => {
    const h = harness({ script: () => Promise.reject(new Error('timeout')) });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000090',
      intentDto(),
    );
    const pending = signedCallback(
      successEvent(res.effect_id, { event_id: 'evt-p1', status: 'pending' }),
    );
    await h.callbacks.receive(OPERATION, pending.raw, pending.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect((await h.intents.read(TENANT, h.scope, res.id)).state).toBe(
      'indeterminate',
    );
    const ok = signedCallback(
      successEvent(res.effect_id, { event_id: 'evt-s1' }),
    );
    await h.callbacks.receive(OPERATION, ok.raw, ok.headers);
    await h.callbacks.receive(OPERATION, ok.raw, ok.headers);
    const late = signedCallback(
      successEvent(res.effect_id, { event_id: 'evt-p2', status: 'pending' }),
    );
    await h.callbacks.receive(OPERATION, late.raw, late.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(String(h.db.provider_settlements.rows[0].amount)).toBe('1500');
    const read = await h.intents.read(TENANT, h.scope, res.id);
    expect(read.state).toBe('settled');
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });
});
