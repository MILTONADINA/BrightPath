import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import type { PrismaService } from '../../prisma/prisma.service';
import type { VerifiedProviderEvent } from './provider-adapter.interface';
import type {
  ProviderStatusAnswer,
  ProviderStatusQueryRequest,
} from './provider-reconcile.helper';
import { ProviderReconcileService } from './provider-reconcile.service';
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

type Row = Record<string, unknown>;
type H = ReturnType<typeof harness>;

/** Minimal where-matcher for the findMany/groupBy calls this service makes. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === null) return value === null || value === undefined;
    if (
      cond &&
      typeof cond === 'object' &&
      !(cond instanceof Date) &&
      !(cond instanceof Prisma.Decimal)
    ) {
      const c = cond as { in?: unknown[]; gt?: string; not?: unknown };
      if (c.in) return c.in.includes(value);
      if (c.gt !== undefined) return String(value) > c.gt;
      if ('not' in c) return value !== c.not;
      return true;
    }
    return value === cond;
  });
}

/** Extend the shared harness with the read surface FR-026 uses. */
function reconcileHarness(opts: Parameters<typeof harness>[0] = {}) {
  const h = harness(opts);
  for (const name of [
    'provider_intents',
    'provider_evidence',
    'provider_settlements',
  ] as const) {
    const t = h.db[name] as unknown as { rows: Row[]; findMany?: jest.Mock };
    t.findMany = jest.fn(({ where, take }: { where: Row; take?: number }) => {
      const hit = t.rows
        .filter((r) => matches(r, where))
        .sort((a, b) => String(a.id).localeCompare(String(b.id)));
      return Promise.resolve(take ? hit.slice(0, take) : hit);
    });
  }
  const audit = h.db.audit_logs as unknown as {
    rows: Row[];
    groupBy?: jest.Mock;
  };
  audit.groupBy = jest.fn(({ where }: { where: Row }) => {
    const latest = new Map<string, Date>();
    for (const r of audit.rows.filter((x) => matches(x, where))) {
      latest.set(String(r.resource_id), (r.created_at as Date) ?? new Date());
    }
    return Promise.resolve(
      [...latest].map(([resource_id, created_at]) => ({
        resource_id,
        _max: { created_at },
      })),
    );
  });
  const reconciler = new ProviderReconcileService(
    h.db as unknown as PrismaService,
    h.admissions,
  );
  return { ...h, reconciler };
}

async function indeterminate(h: H) {
  const res = await h.intents.initiate(
    TENANT,
    h.scope,
    ACTOR,
    `key-${randomUUID()}`,
    intentDto(),
  );
  for (const r of h.db.provider_intents.rows) r.created_at ??= new Date();
  return res;
}

function statusEvent(
  effectId: string,
  over: Partial<VerifiedProviderEvent> = {},
): VerifiedProviderEvent {
  return {
    provider_event_id: `status-${randomUUID()}`,
    account_ref: ACCOUNT,
    merchant_reference: effectId,
    provider_reference: 'prov-ref-1',
    status: 'succeeded',
    amount: '1500.00',
    currency: 'KES',
    ...over,
  };
}

/** Give the sandbox adapter an authenticated status query (test-only). */
function withStatus(
  h: H,
  answer: (req: ProviderStatusQueryRequest) => Promise<ProviderStatusAnswer>,
) {
  const spy = jest.fn(answer);
  (h.adapter as unknown as { queryStatus: jest.Mock }).queryStatus = spy;
  return spy;
}

function run(
  h: ReturnType<typeof reconcileHarness>,
  id: string,
  scope = h.scope,
) {
  const intent = randomUUID();
  return h.reconciler.reconcile(TENANT, scope, ACTOR, id, intent, {
    intent_id: intent,
  });
}

/**
 * FR-026 (BP-PAYMENT-RECONCILE-001): reconcile one indeterminate provider
 * operation to a conclusive or still-indeterminate state without ever
 * creating a new charge or releasing the reservation before outcome proof.
 */
describe('FR-026 provider intent reconciliation', () => {
  it('with no authenticated status available, stays indeterminate with the reservation held and no new charge', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const out = await run(h, res.id);
    expect(out.conclusive).toBe(false);
    expect(out.intent.state).toBe('indeterminate');
    expect(out.intent.reserved).toEqual({ amount: '1500.00', currency: 'KES' });
    expect(out.intent.ledger_settlement_id).toBeNull();
    expect(out.intent.last_checked_at).not.toBeNull();
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
    const check = h.db.audit_logs.rows.find(
      (r) => r.action === 'payment.intent.reconcile_checked',
    );
    expect(check).toMatchObject({
      resource_id: res.id,
      school_id: SCHOOL,
      error_message: 'still_indeterminate',
    });
  });

  it('settles the original reserved intent once from an authenticated status answer, with no second charge', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const event = statusEvent(res.effect_id);
    const spy = withStatus(h, () =>
      Promise.resolve({ authenticated: true, event }),
    );
    const first = await run(h, res.id);
    expect(first.conclusive).toBe(true);
    expect(first.intent.state).toBe('settled');
    expect(first.intent.ledger_settlement_id).toBe(
      h.db.provider_settlements.rows[0].id,
    );
    const second = await run(h, res.id);
    expect(second.intent.ledger_settlement_id).toBe(
      first.intent.ledger_settlement_id,
    );
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(1); // a settled intent is not queried again
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('fails and releases only on authenticated provider failure', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id, { status: 'failed', amount: null }),
      }),
    );
    const out = await run(h, res.id);
    expect(out.intent.state).toBe('failed');
    expect(out.conclusive).toBe(true);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it.each([
    [
      'unauthenticated answer',
      (_req: ProviderStatusQueryRequest) =>
        Promise.resolve<ProviderStatusAnswer>({ authenticated: false }),
    ],
    [
      'connection loss',
      (_req: ProviderStatusQueryRequest) =>
        Promise.reject(new Error('socket hang up')),
    ],
    [
      'pending status',
      (req: ProviderStatusQueryRequest) =>
        Promise.resolve<ProviderStatusAnswer>({
          authenticated: true,
          event: statusEvent(req.effect_id, { status: 'pending' }),
        }),
    ],
  ])(
    '%s keeps the same indeterminate operation and reservation',
    async (_label, answer) => {
      const h = reconcileHarness();
      const res = await indeterminate(h);
      withStatus(h, answer);
      const out = await run(h, res.id);
      expect(out.intent.state).toBe('indeterminate');
      expect(out.intent.id).toBe(res.id);
      expect(out.conclusive).toBe(false);
      expect(h.db.provider_settlements.rows).toHaveLength(0);
    },
  );

  it('a status answer about another effect or account never alters money', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(randomUUID()),
      }),
    );
    expect((await run(h, res.id)).intent.state).toBe('indeterminate');
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id, { account_ref: 'acct-other' }),
      }),
    );
    const out = await run(h, res.id);
    expect(out.intent.state).toBe('indeterminate');
    expect(out.intent.evidence_conflict).toBe('wrong_account_evidence');
    expect(out.conclusive).toBe(false);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('conflicting evidence under one provider event id quarantines the intent and keeps it reserved', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const eventId = 'status-fixed-1';
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id, {
          provider_event_id: eventId,
          status: 'pending',
        }),
      }),
    );
    await run(h, res.id);
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id, { provider_event_id: eventId }),
      }),
    );
    const out = await run(h, res.id);
    expect(out.intent.state).toBe('indeterminate');
    expect(out.intent.evidence_conflict).toBe('contradictory_evidence');
    expect(out.conclusive).toBe(false);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    const check = h.db.audit_logs.rows.filter(
      (r) => r.action === 'payment.intent.reconcile_checked',
    );
    expect(check[check.length - 1].error_message).toBe('quarantined');
  });

  it.each([
    ['admitted scope', {}],
    ['another tenant', { tenant_id: '77777777-7777-4777-8777-777777777777' }],
    ['another school', { organization_id: SIBLING }],
  ])(
    'INV-MONEY-027: conflicting event attached to another intent respects %s',
    async (_label, priorScope) => {
      const h = reconcileHarness();
      const prior = await indeterminate(h);
      const eventId = 'status-repointed';
      withStatus(h, () =>
        Promise.resolve({
          authenticated: true,
          event: statusEvent(prior.effect_id, { provider_event_id: eventId }),
        }),
      );
      await run(h, prior.id);
      const priorRow = h.db.provider_intents.rows.find(
        (r) => r.id === prior.id,
      );
      h.db.invoices.rows[0].total_amount = new Prisma.Decimal('3000.00');
      const current = await indeterminate(h);
      Object.assign(priorRow ?? {}, priorScope);
      withStatus(h, () =>
        Promise.resolve({
          authenticated: true,
          event: statusEvent(current.effect_id, { provider_event_id: eventId }),
        }),
      );
      const out = await run(h, current.id);
      expect(priorRow).toMatchObject({
        state: 'settled',
        evidence_conflict:
          _label === 'admitted scope' ? 'contradictory_evidence' : null,
      });
      expect(h.db.provider_intents.updateMany).toHaveBeenLastCalledWith({
        where: {
          id: { in: [prior.id, current.id] },
          tenant_id: TENANT,
          organization_id: SCHOOL,
        },
        data: {
          evidence_conflict: 'contradictory_evidence',
          version: { increment: 1 },
          updated_at: expect.any(Date),
        },
      });
      expect(out.intent).toMatchObject({
        state: 'indeterminate',
        evidence_conflict: 'contradictory_evidence',
        reserved: { amount: '1500.00', currency: 'KES' },
      });
      expect(out.conclusive).toBe(false);
      expect(h.db.provider_evidence.rows).toHaveLength(1);
      expect(h.db.provider_evidence.rows[0].provider_intent_id).toBe(prior.id);
      expect(h.db.provider_settlements.rows).toHaveLength(1);
      expect(h.db.provider_settlements.rows[0].provider_intent_id).toBe(
        prior.id,
      );
      expect(h.initiateSpy).toHaveBeenCalledTimes(2);
    },
  );

  it('INV-MONEY-027: a rejected conflict write fails reconciliation instead of reporting success', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const event = statusEvent(res.effect_id, { status: 'pending' });
    withStatus(h, () => Promise.resolve({ authenticated: true, event }));
    await run(h, res.id);
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: { ...event, status: 'succeeded' },
      }),
    );
    h.db.provider_intents.updateMany.mockRejectedValueOnce(
      new Error('conflict write failed'),
    );
    const auditCount = h.db.audit_logs.rows.length;
    await expect(run(h, res.id)).rejects.toThrow('conflict write failed');
    expect(h.db.audit_logs.rows).toHaveLength(auditCount);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('recorded success and failure evidence together stay quarantined, never settled or released', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const base = {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      provider_intent_id: res.id,
      verification: 'verified',
      provider_account_ref: ACCOUNT,
      reported_currency: 'KES',
      reported_amount: new Prisma.Decimal('1500.00'),
    };
    h.db.provider_evidence.rows.push(
      { id: randomUUID(), kind: 'succeeded', ...base },
      { id: randomUUID(), kind: 'failed', ...base },
    );
    const out = await run(h, res.id);
    expect(out.intent.evidence_conflict).toBe('contradictory_evidence');
    expect(out.intent.state).toBe('indeterminate');
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('a replayed authentic callback resolves the same recorded event once', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const { raw, headers } = signedCallback(successEvent(res.effect_id));
    await h.callbacks.receive(OPERATION, raw, headers);
    await h.callbacks.receive(OPERATION, raw, headers);
    const out = await run(h, res.id);
    expect(out.intent.state).toBe('settled');
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(h.db.provider_evidence.rows).toHaveLength(1);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('after the initiator is revoked, reconcile still resolves the existing intent and never initiates', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    (h.capability.organizationsWith as jest.Mock).mockResolvedValue([]);
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id),
      }),
    );
    const out = await run(h, res.id);
    expect(out.intent.state).toBe('settled');
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('a removed admission (revoked profile) leaves the intent indeterminate and reserved', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const spy = withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id),
      }),
    );
    jest.spyOn(h.admissions, 'find').mockReturnValue(undefined);
    const out = await run(h, res.id);
    expect(spy).not.toHaveBeenCalled();
    expect(out.intent.state).toBe('indeterminate');
  });

  it('a never-dispatched reservation is reported as not conclusive and is not released', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    Object.assign(h.db.provider_intents.rows[0], {
      state: 'reserved',
      dispatched_at: null,
    });
    const out = await run(h, res.id);
    expect(out.intent.state).toBe('reserved');
    expect(out.conclusive).toBe(false);
  });

  it('refuses another school, a missing Idempotency-Key and an inactive row', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    await expect(
      run(h, res.id, { tenantWide: false, organizationIds: [SIBLING] }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      h.reconciler.reconcile(TENANT, h.scope, ACTOR, res.id, undefined, {
        intent_id: randomUUID(),
      }),
    ).rejects.toBeInstanceOf(DomainException);
    const off = reconcileHarness({ rowsActive: false });
    await expect(run(off, res.id)).rejects.toBeInstanceOf(DomainException);
  });

  it('lists still-indeterminate intents in scope as a bounded page with declared completeness', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const other = {
      ...h.db.provider_intents.rows[0],
      id: randomUUID(),
      organization_id: SIBLING,
    };
    h.db.provider_intents.rows.push(other);
    const page = await h.reconciler.list(TENANT, h.scope, { limit: 100 });
    expect(page.items.map((i) => i.id)).toEqual([res.id]);
    expect(page.complete).toBe(true);
    expect(page.next_cursor).toBeNull();
    const findMany = (
      h.db.provider_intents as unknown as { findMany: jest.Mock }
    ).findMany;
    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
      state: 'indeterminate',
    });
  });
});

describe('BP-PAYMENT-RECONCILE-001 FR-026 reconcile one indeterminate provider operation', () => {
  it('BP-PAYMENT-RECONCILE-001 FR-026 an authenticated status with the wrong amount or currency keeps the operation indeterminate and reserved with a visible conflict and settles nothing', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    for (const over of [{ amount: '1000.00' }, { currency: 'UGX' }]) {
      withStatus(h, () =>
        Promise.resolve({
          authenticated: true,
          event: statusEvent(res.effect_id, over),
        }),
      );
      const out = await run(h, res.id);
      expect(out.conclusive).toBe(false);
      expect(out.intent.state).toBe('indeterminate');
      expect(out.intent.reserved).toEqual({
        amount: '1500.00',
        currency: 'KES',
      });
      expect(out.intent.evidence_conflict).toBe('amount_or_currency_mismatch');
    }
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('BP-PAYMENT-RECONCILE-001 FR-026 an already failed operation is returned as concluded without a status query or a new charge', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id, { status: 'failed', amount: null }),
      }),
    );
    expect((await run(h, res.id)).intent.state).toBe('failed');
    const spy = withStatus(h, () =>
      Promise.resolve({
        authenticated: true,
        event: statusEvent(res.effect_id),
      }),
    );
    const again = await run(h, res.id);
    expect(again.intent.state).toBe('failed');
    expect(again.conclusive).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });
});

describe('BP-PAYMENT-RECONCILE-001 US-19.8 reconcile indeterminate provider operations without a new charge', () => {
  it('BP-PAYMENT-RECONCILE-001 US-19.8 an unauthenticated answer, a pending answer and then authenticated success conclude the same effect once, with one initiation and the reservation held until proof', async () => {
    const h = reconcileHarness();
    const res = await indeterminate(h);
    const answers: ProviderStatusAnswer[] = [
      { authenticated: false },
      {
        authenticated: true,
        event: statusEvent(res.effect_id, { status: 'pending' }),
      },
      { authenticated: true, event: statusEvent(res.effect_id) },
    ];
    const spy = withStatus(h, () =>
      Promise.resolve(answers.shift() as ProviderStatusAnswer),
    );
    for (let i = 0; i < 2; i += 1) {
      const out = await run(h, res.id);
      expect(out.conclusive).toBe(false);
      expect(out.intent.reserved).toEqual({
        amount: '1500.00',
        currency: 'KES',
      });
      expect(out.intent.effect_id).toBe(res.effect_id);
    }
    expect(h.db.provider_settlements.rows).toHaveLength(0);
    const done = await run(h, res.id);
    expect(done).toMatchObject({ conclusive: true });
    expect(done.intent.state).toBe('settled');
    expect(done.intent.effect_id).toBe(res.effect_id);
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    expect(spy).toHaveBeenCalledTimes(3);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });
});
