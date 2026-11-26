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
 * Feature 19 row proof, US-19.7 (BP-PAYMENT-CALLBACK-001,
 * BP-PAYMENT-SETTLE-001, BP-BLUEPRINT-0141-R01-AC-001): authenticated provider
 * callbacks are evidence, never casual settlement. A forged signature, altered
 * raw bytes or a callback to a non-admitted operation is refused with no
 * financial state change; an amount/currency mismatch against the reserved
 * intent marks a visible conflict without settling; only conclusive,
 * account-bound, exactly-matching evidence settles the original reserved
 * intent once, and a replay never duplicates the settlement. Real sandbox
 * adapter (HMAC over exact raw bytes), admission service, callback service and
 * settlement helper; only the database is the in-memory double.
 */
describe('US-19.7 BP-PAYMENT-CALLBACK-001 authenticated callbacks are evidence and settle once', () => {
  async function initiatedKey(key: string) {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      key,
      intentDto(),
    );
    return { h, res };
  }

  it('US-19.7 BP-PAYMENT-CALLBACK-001 a forged signature is refused with no evidence row and no state change', async () => {
    const { h, res } = await initiatedKey('key-us197-forged');
    const before = JSON.stringify(h.db.provider_intents.rows);
    const forged = signedCallback(
      successEvent(res.effect_id),
      Buffer.from('wrong-key'),
    );
    await h.callbacks.receive(OPERATION, forged.raw, forged.headers);
    expect(JSON.stringify(h.db.provider_intents.rows)).toBe(before);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(
      h.db.audit_logs.rows.some((row) => String(row.action).includes('reject')),
    ).toBe(true);
  });

  it('US-19.7 BP-PAYMENT-CALLBACK-001 a callback to a non-admitted operation is dropped without touching money', async () => {
    const { h, res } = await initiatedKey('key-us197-unadmitted');
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive('sandbox.ke.collect.v9', cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_intents.rows[0].state).toBe('indeterminate');
  });

  it('US-19.7 BP-PAYMENT-SETTLE-001 an amount mismatch against the reserved intent is a visible conflict, never a settlement', async () => {
    const { h, res } = await initiatedKey('key-us197-amount');
    const cb = signedCallback(
      successEvent(res.effect_id, { amount: '999.99' }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    const intent = h.db.provider_intents.rows[0];
    expect(intent.evidence_conflict).toBe('amount_or_currency_mismatch');
    // Never settled: still awaiting reconciliation, not failed, not settled.
    expect(intent.state).toBe('indeterminate');
  });

  it('US-19.7 BP-PAYMENT-CALLBACK-001 a wrong-merchant account on a second admitted operation never settles this intent', async () => {
    const other = admission({
      catalogue_operation_id: 'sandbox.ke.collect.v3',
      merchant_account_ref: 'acct-sandbox-003',
    });
    const h = harness({ register: [admission(), other] });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-us197-account',
      intentDto(),
    );
    const cb = signedCallback(
      successEvent(res.effect_id, { account_ref: 'acct-sandbox-003' }),
    );
    await h.callbacks.receive('sandbox.ke.collect.v3', cb.raw, cb.headers);
    // The event names this tenant's effect but routes to another account: it
    // correlates to no intent here, so no money moves.
    expect(h.db.provider_evidence.rows[0].verification).toBe(
      'unmatched_intent',
    );
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_intents.rows[0].state).toBe('indeterminate');
  });

  it('US-19.7 BP-PAYMENT-SETTLE-001 the authentic success settles the reserved intent once and a replay adds no second settlement', async () => {
    const { h, res } = await initiatedKey('key-us197-once');
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows[0].provider_intent_id).toBe(res.id);
    expect(String(h.db.provider_settlements.rows[0].amount)).toBe('1500');
    expect((await h.intents.read(TENANT, h.scope, res.id)).state).toBe(
      'settled',
    );
    expect(h.db.provider_evidence.rows).toHaveLength(1);
  });

  it('US-19.7 BP-PAYMENT-SETTLE-001 initiation alone is never a settled fact', async () => {
    const { h, res } = await initiatedKey('key-us197-init');
    expect(res.state).toBe('indeterminate');
    expect(h.db.provider_intents.rows[0].state).toBe('indeterminate');
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });
});
