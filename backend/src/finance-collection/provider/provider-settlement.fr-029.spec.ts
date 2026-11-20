import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isConclusiveSettlementEvidence } from './provider-settlement.helper';
import {
  ACCOUNT,
  ACTOR,
  harness,
  intentDto,
  OPERATION,
  SCHOOL,
  SIBLING,
  signedCallback,
  successEvent,
  TENANT,
} from './provider.spec-harness';

const intent = {
  id: 'i1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  provider_account_ref: ACCOUNT,
  state: 'indeterminate',
  reserved_amount: new Prisma.Decimal('1500.00'),
  currency: 'KES',
  evidence_conflict: null,
};
const evidence = {
  id: 'e1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  provider_intent_id: 'i1',
  provider_account_ref: ACCOUNT,
  verification: 'verified',
  kind: 'succeeded',
  reported_amount: new Prisma.Decimal('1500.00'),
  reported_currency: 'KES',
};

/**
 * FR-029 (BP-PAYMENT-SETTLE-001): a settlement fact exists only from
 * authenticated, account-bound, conclusive evidence, one per intent.
 * Initiation, acceptance, redirect and timeout never create it.
 */
describe('FR-029 provider settlement fact', () => {
  it('only verified, succeeded, same-account, exact-amount, same-currency evidence is conclusive', () => {
    expect(isConclusiveSettlementEvidence(intent, evidence)).toBe(true);
    for (const over of [
      { verification: 'account_mismatch' },
      { kind: 'pending' },
      { kind: 'failed' },
      { provider_account_ref: 'acct-other' },
      { reported_currency: 'UGX' },
      { reported_amount: new Prisma.Decimal('1499.99') },
      { reported_amount: null },
      { provider_intent_id: 'i2' },
      { organization_id: SIBLING },
    ]) {
      expect(
        isConclusiveSettlementEvidence(intent, { ...evidence, ...over }),
      ).toBe(false);
    }
  });

  it('initiation, acceptance and timeout create no settlement fact', async () => {
    for (const script of [
      () =>
        Promise.resolve({ kind: 'accepted' as const, provider_reference: 'r' }),
      () => Promise.reject(new Error('timeout')),
    ]) {
      const h = harness({ script });
      await h.intents.initiate(
        TENANT,
        h.scope,
        ACTOR,
        `key-${Math.random()}`.replace('.', ''),
        intentDto(),
      );
      expect(h.db.provider_settlements.rows).toHaveLength(0);
    }
  });

  it('a pending (redirect/prompt-like) callback is evidence but never settlement', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000050',
      intentDto(),
    );
    const cb = signedCallback(
      successEvent(res.effect_id, { status: 'pending' }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('two distinct success events create one settlement per intent', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000051',
      intentDto(),
    );
    for (const id of ['evt-a', 'evt-b']) {
      const cb = signedCallback(successEvent(res.effect_id, { event_id: id }));
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    }
    expect(h.db.provider_evidence.rows).toHaveLength(2);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
  });

  it('an amount mismatch leaves a visible indeterminate dispute', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000052',
      intentDto(),
    );
    const cb = signedCallback(
      successEvent(res.effect_id, { amount: '1000.00' }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    const read = await h.intents.read(TENANT, h.scope, res.id);
    expect(read.state).toBe('indeterminate');
    expect(read.evidence_conflict).toBe('amount_or_currency_mismatch');
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('settlement waits while the settle row is not activatable, and the ledger method is idempotent', async () => {
    const h = harness();
    const rowActive = jest
      .spyOn(h.admissions, 'rowActive')
      .mockReturnValue(false);
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000053',
      intentDto(),
    );
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    const evidenceId = h.db.provider_evidence.rows[0].id as string;
    expect(
      await h.settlements.recordFromEvidence(TENANT, SCHOOL, evidenceId),
    ).toBeNull();
    rowActive.mockReturnValue(true);
    const fact = await h.settlements.recordFromEvidence(
      TENANT,
      SCHOOL,
      evidenceId,
    );
    const replay = await h.settlements.recordFromEvidence(
      TENANT,
      SCHOOL,
      evidenceId,
    );
    expect(fact?.amount).toBe('1500.00');
    expect(replay?.id).toBe(fact?.id);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect((await h.intents.read(TENANT, h.scope, res.id)).state).toBe(
      'settled',
    );
  });

  it('the ledger read is scoped to tenant AND school', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000054',
      intentDto(),
    );
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    const id = h.db.provider_settlements.rows[0].id as string;
    await expect(
      h.settlements.readForLedger(TENANT, SCHOOL, id),
    ).resolves.toMatchObject({ currency: 'KES' });
    await expect(
      h.settlements.readForLedger(TENANT, SIBLING, id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      await h.settlements.recordFromEvidence(TENANT, SIBLING, id),
    ).toBeNull();
  });
});

describe('BP-PAYMENT-SETTLE-001 FR-029 one source-linked settlement from conclusive evidence', () => {
  it('BP-PAYMENT-SETTLE-001 FR-029 the one settlement links to the verified evidence and its account, and later wrong-account or contradictory evidence leaves it unedited with a visible dispute', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000080',
      intentDto(),
    );
    const ok = signedCallback(
      successEvent(res.effect_id, { event_id: 'evt-ok' }),
    );
    await h.callbacks.receive(OPERATION, ok.raw, ok.headers);
    const [settlement] = h.db.provider_settlements.rows;
    const evidence = h.db.provider_evidence.rows.find(
      (r) => r.provider_event_id === 'evt-ok',
    );
    expect(settlement).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      provider_intent_id: res.id,
      provider_account_ref: ACCOUNT,
      currency: 'KES',
      evidence_id: evidence?.id,
    });
    expect(String(settlement.amount)).toBe('1500');
    const snapshot = JSON.stringify(settlement);
    for (const over of [
      { event_id: 'evt-w', account_ref: 'acct-other' },
      { event_id: 'evt-f', status: 'failed' },
    ]) {
      const cb = signedCallback(successEvent(res.effect_id, over));
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    }
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(JSON.stringify(h.db.provider_settlements.rows[0])).toBe(snapshot);
    const read = await h.intents.read(TENANT, h.scope, res.id);
    expect(read.state).toBe('settled');
    expect(read.evidence_conflict).not.toBeNull();
  });
});
