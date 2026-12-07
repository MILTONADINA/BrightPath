import { createHmac, randomUUID } from 'node:crypto';
import type { RawBodyRequest } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { PaymentProviderCallbackController } from './provider-callback.controller';
import { PROVIDER_CALLBACK_MAX_BYTES } from './provider-callback.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
} from './provider-sandbox.adapter';
import {
  ACCOUNT,
  ACTOR,
  admission,
  harness,
  intentDto,
  OPERATION,
  SCHOOL,
  SIGNING_KEY,
  successEvent,
  TENANT,
} from './provider.spec-harness';

/**
 * Cloud wave C24 attack tests (IFE-10..IFE-13): forged, replayed,
 * cross-tenant and tampered collection-provider callbacks against the real
 * callback service, evidence helper and sandbox adapter, with a fake Prisma
 * (the shared harness) and a fixed clock.
 */
const FIXED_MS = Date.UTC(2026, 11, 4, 9, 0, 0);
const FIXED_TS = Math.floor(FIXED_MS / 1000);

const TENANT_B = '77777777-7777-4777-8777-777777777777';
const SCHOOL_B = '88888888-8888-4888-8888-888888888888';
const OPERATION_B = 'sandbox.ke.collect.b.v1';
const ACCOUNT_B = 'acct-sandbox-b';
const EFFECT_B = '99999999-9999-4999-8999-999999999999';

type Body = Record<string, unknown>;

function sign(
  body: Body | Buffer,
  opts: { key?: Buffer; ts?: number } = {},
): { raw: Buffer; headers: Record<string, string> } {
  const raw = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  const ts = String(opts.ts ?? FIXED_TS);
  const sig = createHmac('sha256', opts.key ?? SIGNING_KEY)
    .update(Buffer.concat([Buffer.from(`${ts}.`), raw]))
    .digest('hex');
  return {
    raw,
    headers: {
      [SANDBOX_SIGNATURE_HEADER]: sig,
      [SANDBOX_TIMESTAMP_HEADER]: ts,
    },
  };
}

function request(
  body: Buffer,
  headers: Record<string, string>,
): RawBodyRequest<Request> {
  const req: RawBodyRequest<Request> = Object.assign(Object.create(null), {
    body,
    headers,
  });
  return req;
}

async function initiated(h: ReturnType<typeof harness>) {
  return h.intents.initiate(
    TENANT,
    h.scope,
    ACTOR,
    `key-c24-${randomUUID()}`,
    intentDto(),
  );
}

/** A snapshot of every row the callback path may write. */
function writes(h: ReturnType<typeof harness>) {
  return JSON.stringify({
    evidence: h.db.provider_evidence.rows,
    intents: h.db.provider_intents.rows,
    settlements: h.db.provider_settlements.rows,
  });
}

/** Tenant B's intent, seeded as its own initiation would have written it. */
function seedTenantBIntent(
  h: ReturnType<typeof harness>,
  over: Record<string, unknown> = {},
) {
  const row = {
    id: randomUUID(),
    tenant_id: TENANT_B,
    organization_id: SCHOOL_B,
    catalogue_operation_id: OPERATION_B,
    provider_account_ref: ACCOUNT_B,
    effect_id: EFFECT_B,
    state: 'indeterminate',
    reserved_amount: new Prisma.Decimal('1500.00'),
    currency: 'KES',
    evidence_conflict: null,
    version: 1,
    ...over,
  };
  h.db.provider_intents.rows.push(row);
  return { ...row };
}

function twoTenantHarness() {
  return harness({
    register: [
      admission(),
      admission({
        catalogue_operation_id: OPERATION_B,
        merchant_account_ref: ACCOUNT_B,
        tenant_id: TENANT_B,
        organization_id: SCHOOL_B,
      }),
    ],
  });
}

beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(FIXED_MS);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('IFE-10 forged provider callbacks', () => {
  it('IFE-10: unsigned, wrong-key and garbage-signature callbacks get the identical ack and write zero evidence/intent/settlement rows', async () => {
    const h = harness();
    const controller = new PaymentProviderCallbackController(h.callbacks);
    const res = await initiated(h);
    const params = { operationId: OPERATION };
    const before = writes(h);
    const body = successEvent(res.effect_id);
    const genuine = sign(body);
    const attempts: Array<{ raw: Buffer; headers: Record<string, string> }> = [
      { raw: genuine.raw, headers: {} },
      {
        raw: genuine.raw,
        headers: { [SANDBOX_TIMESTAMP_HEADER]: String(FIXED_TS) },
      },
      sign(body, { key: Buffer.from('attacker-key') }),
      {
        raw: genuine.raw,
        headers: {
          ...genuine.headers,
          [SANDBOX_SIGNATURE_HEADER]: 'a'.repeat(64),
        },
      },
      {
        raw: genuine.raw,
        headers: { ...genuine.headers, [SANDBOX_SIGNATURE_HEADER]: 'not-hex' },
      },
      {
        // Signature over the body but not bound to this timestamp.
        raw: genuine.raw,
        headers: {
          ...genuine.headers,
          [SANDBOX_TIMESTAMP_HEADER]: String(FIXED_TS - 1),
        },
      },
    ];
    const acks = [];
    for (const a of attempts) {
      acks.push(await controller.receive(params, request(a.raw, a.headers)));
    }
    expect(writes(h)).toBe(before);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_intents.rows[0].state).toBe('indeterminate');
    expect(h.db.provider_intents.rows[0].evidence_conflict).toBeNull();
    const accepted = await controller.receive(
      params,
      request(genuine.raw, genuine.headers),
    );
    for (const ack of acks) expect(ack).toEqual(accepted);
    expect(accepted).toEqual({ received: true });
    expect(h.db.provider_evidence.rows).toHaveLength(1);
  });

  it('IFE-10: a body tampered after signing (amount, status, merchant reference) writes nothing', async () => {
    const h = harness();
    const res = await initiated(h);
    const original = sign(successEvent(res.effect_id, { status: 'pending' }));
    const before = writes(h);
    for (const [from, to] of [
      ['pending', 'succeeded'],
      ['1500.00', '1.00'],
      [res.effect_id, EFFECT_B],
    ]) {
      const tampered = Buffer.from(
        original.raw.toString('utf8').replace(from, to),
      );
      expect(tampered.equals(original.raw)).toBe(false);
      await h.callbacks.receive(OPERATION, tampered, original.headers);
    }
    expect(writes(h)).toBe(before);
    const reasons = h.db.audit_logs.rows
      .filter((r) => r.action === 'payment.evidence.rejected')
      .map((r) => r.error_message);
    expect(reasons).toEqual([
      'signature_invalid',
      'signature_invalid',
      'signature_invalid',
    ]);
  });
});

describe('IFE-11 replayed provider callbacks', () => {
  it('IFE-11: an identical replay inside the window writes nothing new', async () => {
    const h = harness();
    const res = await initiated(h);
    const cb = sign(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    const before = writes(h);
    const auditsBefore = h.db.audit_logs.rows.length;
    jest.spyOn(Date, 'now').mockReturnValue(FIXED_MS + 299_000);
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(writes(h)).toBe(before);
    expect(h.db.audit_logs.rows).toHaveLength(auditsBefore);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
  });

  it('IFE-11: a genuinely signed callback outside the 300s window (past or future) is refused', async () => {
    const h = harness();
    const res = await initiated(h);
    const before = writes(h);
    for (const ts of [FIXED_TS - 301, FIXED_TS + 301, 1000]) {
      const cb = sign(successEvent(res.effect_id), { ts });
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    }
    // A capture replayed after the window closes.
    const captured = sign(successEvent(res.effect_id));
    jest.spyOn(Date, 'now').mockReturnValue(FIXED_MS + 301_000);
    await h.callbacks.receive(OPERATION, captured.raw, captured.headers);
    expect(writes(h)).toBe(before);
    const reasons = h.db.audit_logs.rows
      .filter((r) => r.action === 'payment.evidence.rejected')
      .map((r) => r.error_message);
    expect(reasons).toEqual(Array(4).fill('timestamp_out_of_window'));
  });

  it('IFE-11: a re-signed conflicting event with a recorded event id marks contradictory_evidence and never settles', async () => {
    for (const firstStatus of ['pending', 'failed']) {
      const h = harness();
      const res = await initiated(h);
      const ev = successEvent(res.effect_id, { status: firstStatus });
      const first = sign(ev);
      await h.callbacks.receive(OPERATION, first.raw, first.headers);
      const conflicting = sign(
        { ...ev, status: 'succeeded' },
        { ts: FIXED_TS + 5 },
      );
      await h.callbacks.receive(
        OPERATION,
        conflicting.raw,
        conflicting.headers,
      );
      expect(h.db.provider_evidence.rows).toHaveLength(1);
      expect(h.db.provider_evidence.rows[0].kind).toBe(firstStatus);
      expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
        'contradictory_evidence',
      );
      expect(h.db.provider_intents.rows[0].state).not.toBe('settled');
      expect(h.db.provider_settlements.rows).toHaveLength(0);
      expect(
        h.db.audit_logs.rows.some(
          (r) => r.error_message === 'replayed_event_conflict',
        ),
      ).toBe(true);
    }
  });

  it('IFE-11: an oversized but validly signed body is ignored unread', async () => {
    const h = harness();
    const res = await initiated(h);
    const before = writes(h);
    const auditsBefore = h.db.audit_logs.rows.length;
    const padded = Buffer.from(
      JSON.stringify({
        ...successEvent(res.effect_id),
        pad: 'x'.repeat(PROVIDER_CALLBACK_MAX_BYTES),
      }),
    );
    const cb = sign(padded);
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(writes(h)).toBe(before);
    expect(h.db.audit_logs.rows).toHaveLength(auditsBefore);
  });
});

describe('IFE-12 cross-tenant provider callbacks', () => {
  it("IFE-12: a callback on tenant A's operation naming tenant B's payment reference never touches B's intent", async () => {
    const h = twoTenantHarness();
    const bBefore = seedTenantBIntent(h);
    for (const account of [ACCOUNT, ACCOUNT_B]) {
      for (const status of ['succeeded', 'failed']) {
        const cb = sign(
          successEvent(EFFECT_B, {
            account_ref: account,
            status,
            tenant_id: TENANT_B,
            organization_id: SCHOOL_B,
          }),
        );
        await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
      }
    }
    expect(h.db.provider_intents.rows[0]).toEqual(bBefore);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_evidence.rows).toHaveLength(4);
    for (const ev of h.db.provider_evidence.rows) {
      expect(ev.tenant_id).toBe(TENANT);
      expect(ev.organization_id).toBe(SCHOOL);
      expect(ev.provider_account_ref).toBe(ACCOUNT);
      expect(ev.provider_intent_id).toBeNull();
    }
    expect(h.db.provider_evidence.rows.map((r) => r.verification)).toEqual([
      'unmatched_intent',
      'unmatched_intent',
      'account_mismatch',
      'account_mismatch',
    ]);
    expect(h.db.audit_logs.rows.every((r) => r.tenant_id !== TENANT_B)).toBe(
      true,
    );
  });

  it("IFE-12: tenant B's intent sharing school, operation and account refs is still unreachable from tenant A's admission", async () => {
    const h = twoTenantHarness();
    const bBefore = seedTenantBIntent(h, {
      organization_id: SCHOOL,
      catalogue_operation_id: OPERATION,
      provider_account_ref: ACCOUNT,
    });
    const cb = sign(successEvent(EFFECT_B, { status: 'failed' }));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_intents.rows[0]).toEqual(bBefore);
    expect(h.db.provider_evidence.rows[0].provider_intent_id).toBeNull();
    expect(h.db.provider_evidence.rows[0].verification).toBe(
      'unmatched_intent',
    );
  });

  it("IFE-12: a conflicting replay of tenant B's event id through tenant A never marks B's intent disputed", async () => {
    const h = twoTenantHarness();
    const bBefore = seedTenantBIntent(h);
    h.db.provider_evidence.rows.push({
      id: randomUUID(),
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
      provider_account_ref: ACCOUNT_B,
      provider_event_id: 'evt-tenant-b',
      provider_intent_id: bBefore.id,
      canonical_digest: 'b'.repeat(64),
      kind: 'pending',
    });
    const cb = sign(
      successEvent(EFFECT_B, {
        event_id: 'evt-tenant-b',
        account_ref: ACCOUNT_B,
      }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_intents.rows[0]).toEqual(bBefore);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    const recorded = h.db.provider_evidence.rows[1];
    expect(recorded.tenant_id).toBe(TENANT);
    expect(recorded.provider_account_ref).toBe(ACCOUNT);
    expect(recorded.reported_account_ref).toBe(ACCOUNT_B);
  });
});

describe('IFE-13 tampered amount or currency in an authentic callback', () => {
  const variants: Array<Record<string, unknown>> = [
    { amount: '1499.99' },
    { amount: '1500.01' },
    { amount: '1500.0' },
    { amount: '1500.001' },
    { amount: '01500.00' },
    { amount: '1,500.00' },
    { amount: '1500.00 ' },
    { amount: '-1500.00' },
    { amount: '1.5e3' },
    { amount: null },
    { currency: 'UGX' },
    { currency: 'kes' },
    { currency: 'KESX' },
    { currency: null },
  ];

  it.each(variants)(
    'IFE-13: a succeeded callback with %p never settles and is recorded as a mismatch',
    async (over) => {
      const h = harness();
      const res = await initiated(h);
      const cb = sign(successEvent(res.effect_id, over));
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
      const [ev] = h.db.provider_evidence.rows;
      expect(ev.verification).toBe('amount_mismatch');
      expect(h.db.provider_settlements.rows).toHaveLength(0);
      expect(h.db.provider_intents.rows[0].state).not.toBe('settled');
      expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
        'amount_or_currency_mismatch',
      );
      const amount = 'amount' in over ? over.amount : '1500.00';
      const currency = 'currency' in over ? over.currency : 'KES';
      const wellFormedAmount =
        typeof amount === 'string' && /^(0|[1-9]\d{0,12})\.\d{2}$/.test(amount);
      const wellFormedCurrency =
        typeof currency === 'string' && /^[A-Z]{3}$/.test(currency);
      if (wellFormedAmount) {
        expect(new Prisma.Decimal(String(ev.reported_amount)).toFixed(2)).toBe(
          amount,
        );
      } else expect(ev.reported_amount).toBeNull();
      expect(ev.reported_currency).toBe(wellFormedCurrency ? currency : null);
    },
  );

  it('IFE-13: a mismatched amount followed by the same event id carrying the exact amount stays unsettled', async () => {
    const h = harness();
    const res = await initiated(h);
    const ev = successEvent(res.effect_id, { amount: '1.00' });
    const first = sign(ev);
    await h.callbacks.receive(OPERATION, first.raw, first.headers);
    const fixed = sign({ ...ev, amount: '1500.00' });
    await h.callbacks.receive(OPERATION, fixed.raw, fixed.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_intents.rows[0].state).not.toBe('settled');
  });
});
