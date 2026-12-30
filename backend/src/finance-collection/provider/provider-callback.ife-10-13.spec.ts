import { createHmac, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import {
  ACCOUNT,
  ACTOR,
  harness,
  intentDto,
  OPERATION,
  SCHOOL,
  SIGNING_KEY,
  signedCallback,
  successEvent,
  TENANT,
} from './provider.spec-harness';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
} from './provider-sandbox.adapter';

/**
 * C24 attack tests (IFE-10..IFE-13) against provider callback intake:
 * forged, replayed, cross-tenant and tampered callbacks. Synthetic data only;
 * a fixed clock drives the sandbox adapter's replay window.
 */
const FIXED_MS = Date.UTC(2026, 11, 4, 9, 0, 0);
const OTHER_TENANT = '77777777-7777-4777-8777-777777777777';
const OTHER_SCHOOL = '88888888-8888-4888-8888-888888888888';

let nowMs = FIXED_MS;
beforeEach(() => {
  nowMs = FIXED_MS;
  jest.spyOn(Date, 'now').mockImplementation(() => nowMs);
});
afterEach(() => jest.restoreAllMocks());

type H = ReturnType<typeof harness>;

async function initiated(h: H, key = `key-${randomUUID()}`) {
  return h.intents.initiate(TENANT, h.scope, ACTOR, key, intentDto());
}

function snapshot(h: H) {
  return JSON.stringify(
    h.db.provider_intents.rows.map((r) => [
      r.id,
      r.state,
      r.evidence_conflict,
      r.version,
    ]),
  );
}

function signAt(raw: Buffer, ts: string, key: Buffer = SIGNING_KEY) {
  return createHmac('sha256', key)
    .update(Buffer.concat([Buffer.from(`${ts}.`), raw]))
    .digest('hex');
}

describe('IFE-10 forged callbacks', () => {
  it('IFE-10: unsigned, wrong-key, truncated and altered callbacks get the same ack and write zero evidence or intent rows', async () => {
    const h = harness();
    const res = await initiated(h);
    const before = snapshot(h);
    const good = signedCallback(successEvent(res.effect_id));
    const ts = good.headers[SANDBOX_TIMESTAMP_HEADER];
    const forgeries: Array<[Buffer, Record<string, string | string[]>]> = [
      [good.raw, {}],
      [good.raw, { [SANDBOX_TIMESTAMP_HEADER]: ts }],
      [
        good.raw,
        { [SANDBOX_SIGNATURE_HEADER]: '', [SANDBOX_TIMESTAMP_HEADER]: ts },
      ],
      [
        good.raw,
        {
          [SANDBOX_SIGNATURE_HEADER]: signAt(good.raw, ts, Buffer.from('x')),
          [SANDBOX_TIMESTAMP_HEADER]: ts,
        },
      ],
      [
        good.raw,
        {
          [SANDBOX_SIGNATURE_HEADER]: good.headers[
            SANDBOX_SIGNATURE_HEADER
          ].slice(0, 32),
          [SANDBOX_TIMESTAMP_HEADER]: ts,
        },
      ],
      [
        good.raw,
        {
          [SANDBOX_SIGNATURE_HEADER]: [
            'f'.repeat(64),
            good.headers[SANDBOX_SIGNATURE_HEADER],
          ],
          [SANDBOX_TIMESTAMP_HEADER]: ts,
        },
      ],
      [
        Buffer.from(good.raw.toString('utf8').replace('succeeded', 'failed')),
        good.headers,
      ],
      [
        good.raw,
        {
          ...good.headers,
          [SANDBOX_TIMESTAMP_HEADER]: String(Number(ts) - 1),
        },
      ],
    ];
    for (const [raw, headers] of forgeries) {
      await expect(
        h.callbacks.receive(OPERATION, raw, headers),
      ).resolves.toBeUndefined();
    }
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(snapshot(h)).toBe(before);
    expect(h.db.provider_evidence.create).not.toHaveBeenCalled();
    const rejected = h.db.audit_logs.rows.filter(
      (r) => r.action === 'payment.evidence.rejected',
    );
    expect(rejected).toHaveLength(forgeries.length);
  });
});

describe('IFE-11 replayed callbacks', () => {
  it('IFE-11: an exact replay inside the window writes nothing new', async () => {
    const h = harness();
    const res = await initiated(h);
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    const audits = h.db.audit_logs.rows.length;
    const before = snapshot(h);
    nowMs = FIXED_MS + 299_000;
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(h.db.audit_logs.rows).toHaveLength(audits);
    expect(snapshot(h)).toBe(before);
  });

  it('IFE-11: a correctly signed callback delivered outside the window is refused', async () => {
    const h = harness();
    const res = await initiated(h);
    const cb = signedCallback(successEvent(res.effect_id));
    nowMs = FIXED_MS + 301_000;
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    nowMs = FIXED_MS - 301_000;
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(
      h.db.audit_logs.rows
        .filter((r) => r.action === 'payment.evidence.rejected')
        .map((r) => r.error_message),
    ).toEqual(['timestamp_out_of_window', 'timestamp_out_of_window']);
  });

  it('IFE-11: a re-signed conflicting event with the same id marks the intent contradictory_evidence and never settles', async () => {
    const h = harness();
    const res = await initiated(h);
    const ev = successEvent(res.effect_id, { status: 'pending' });
    const first = signedCallback(ev);
    await h.callbacks.receive(OPERATION, first.raw, first.headers);
    nowMs = FIXED_MS + 1_000;
    const second = signedCallback({ ...ev, status: 'succeeded' });
    await h.callbacks.receive(OPERATION, second.raw, second.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_intents.rows[0].state).not.toBe('settled');
    expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
      'contradictory_evidence',
    );
  });

  it('IFE-11: a re-signed conflicting event that drops or re-points the merchant reference still disputes the intent the event id first named', async () => {
    for (const over of [
      { merchant_reference: null },
      { merchant_reference: '00000000-0000-4000-8000-000000000009' },
      { merchant_reference: 'not-a-uuid' },
    ]) {
      const h = harness();
      const res = await initiated(h);
      const ev = successEvent(res.effect_id, { event_id: 'evt-ife-11' });
      const first = signedCallback(ev);
      await h.callbacks.receive(OPERATION, first.raw, first.headers);
      expect(h.db.provider_settlements.rows).toHaveLength(1);
      const versionBefore = h.db.provider_intents.rows[0].version;
      const conflicting = signedCallback({ ...ev, status: 'failed', ...over });
      await h.callbacks.receive(
        OPERATION,
        conflicting.raw,
        conflicting.headers,
      );
      expect(h.db.provider_evidence.rows).toHaveLength(1);
      expect(h.db.provider_settlements.rows).toHaveLength(1);
      expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
        'contradictory_evidence',
      );
      expect(h.db.provider_intents.rows[0].version).toBe(
        Number(versionBefore) + 1,
      );
      expect(
        h.db.audit_logs.rows.filter(
          (r) => r.error_message === 'replayed_event_conflict',
        ),
      ).toHaveLength(1);
    }
  });
});

describe('IFE-12 cross-tenant callbacks', () => {
  function plantForeignIntent(h: H) {
    const effect = randomUUID();
    const row: Record<string, unknown> = {
      id: randomUUID(),
      tenant_id: OTHER_TENANT,
      organization_id: OTHER_SCHOOL,
      catalogue_operation_id: OPERATION,
      provider_account_ref: ACCOUNT,
      effect_id: effect,
      state: 'indeterminate',
      reserved_amount: new Prisma.Decimal('1500.00'),
      currency: 'KES',
      evidence_conflict: null,
      version: 1,
    };
    h.db.provider_intents.rows.push(row);
    return { effect, row };
  }

  it("IFE-12: a callback naming another tenant's payment reference never touches that tenant's intent", async () => {
    const h = harness();
    const { effect, row } = plantForeignIntent(h);
    const before = JSON.stringify(row);
    for (const status of ['succeeded', 'failed']) {
      const cb = signedCallback(successEvent(effect, { status }));
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    }
    expect(JSON.stringify(row)).toBe(before);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.db.provider_evidence.rows).toHaveLength(2);
    for (const ev of h.db.provider_evidence.rows) {
      expect(ev.tenant_id).toBe(TENANT);
      expect(ev.organization_id).toBe(SCHOOL);
      expect(ev.provider_intent_id).toBeNull();
      expect(ev.verification).toBe('unmatched_intent');
    }
    expect(
      h.db.audit_logs.rows.every((r) => r.tenant_id !== OTHER_TENANT),
    ).toBe(true);
  });

  it("IFE-12: a conflicting replay naming another tenant's reference cannot dispute that tenant's intent", async () => {
    const h = harness();
    const { effect, row } = plantForeignIntent(h);
    const before = JSON.stringify(row);
    const ev = successEvent(effect, { event_id: 'evt-ife-12' });
    const first = signedCallback(ev);
    await h.callbacks.receive(OPERATION, first.raw, first.headers);
    const second = signedCallback({ ...ev, status: 'failed' });
    await h.callbacks.receive(OPERATION, second.raw, second.headers);
    expect(JSON.stringify(row)).toBe(before);
  });
  it('IFE-12: a recorded evidence row pointing at a foreign intent cannot carry a conflicting replay into that tenant', async () => {
    const h = harness();
    const { row } = plantForeignIntent(h);
    const before = JSON.stringify(row);
    // A planted/legacy prior row under this admission naming a foreign intent.
    h.db.provider_evidence.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      provider_account_ref: ACCOUNT,
      provider_event_id: 'evt-ife-12-planted',
      provider_intent_id: row.id,
      canonical_digest: 'f'.repeat(64),
    });
    const own = await initiated(h);
    const cb = signedCallback(
      successEvent(own.effect_id, { event_id: 'evt-ife-12-planted' }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(JSON.stringify(row)).toBe(before);
    const ownRow = h.db.provider_intents.rows.find((r) => r.id === own.id);
    expect(ownRow?.evidence_conflict).toBe('contradictory_evidence');
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });
});

describe('IFE-13 tampered amount or currency', () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ['lower amount', { amount: '1499.99' }],
    ['higher amount', { amount: '1500.01' }],
    ['one decimal', { amount: '1500.0' }],
    ['no decimals', { amount: '1500' }],
    ['grouped', { amount: '1,500.00' }],
    ['signed', { amount: '+1500.00' }],
    ['leading zero', { amount: '01500.00' }],
    ['three decimals', { amount: '1500.000' }],
    ['exponent', { amount: '1.5e3' }],
    ['numeric json', { amount: 1500 }],
    ['missing amount', { amount: null }],
    ['other currency', { currency: 'UGX' }],
    ['lower-case currency', { currency: 'kes' }],
    ['long currency', { currency: 'KESX' }],
    ['missing currency', { currency: null }],
  ];

  it.each(cases)(
    'IFE-13: a %s success never settles and is recorded as a mismatch',
    async (_label, over) => {
      const h = harness();
      const res = await initiated(h);
      const cb = signedCallback(successEvent(res.effect_id, over));
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
      expect(h.db.provider_settlements.rows).toHaveLength(0);
      expect(h.db.provider_evidence.rows).toHaveLength(1);
      const ev = h.db.provider_evidence.rows[0];
      expect(ev.verification).toBe('amount_mismatch');
      if (ev.reported_amount !== null) {
        expect(ev.reported_amount).toBeInstanceOf(Prisma.Decimal);
      }
      if (ev.reported_currency !== null) {
        expect(ev.reported_currency).toMatch(/^[A-Z]{3}$/);
      }
      expect(h.db.provider_intents.rows[0].state).not.toBe('settled');
      expect(h.db.provider_intents.rows[0].evidence_conflict).toBe(
        'amount_or_currency_mismatch',
      );
    },
  );

  it('IFE-13: the exact amount and currency still settles (control)', async () => {
    const h = harness();
    const res = await initiated(h);
    const cb = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows[0].verification).toBe('verified');
    expect(h.db.provider_settlements.rows).toHaveLength(1);
  });
});
