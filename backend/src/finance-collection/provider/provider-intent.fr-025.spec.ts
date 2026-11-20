import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import {
  ACTOR,
  harness,
  intentDto,
  SCHOOL,
  SIBLING,
  TENANT,
} from './provider.spec-harness';

/**
 * FR-025 (BP-PAYMENT-INITIATE-001): reserve/initiate one payment intent
 * against one admitted operation/account with ZERO_OR_ONE charge effect.
 */
describe('FR-025 provider payment initiation', () => {
  it('reserves the server-derived amount and currency and never reports settled', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000020',
      intentDto(),
    );
    expect(res.reserved_amount).toBe('1500.00');
    expect(res.currency).toBe('KES');
    expect(res.state).toBe('indeterminate'); // accepted is not settled
    expect(res.effect_id).toMatch(/^[0-9a-f-]{36}$/);
    const req = h.initiateSpy.mock.calls[0][0];
    expect(req.amount).toBe('1500.00');
    expect(req.effect_id).toBe(res.effect_id);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('a retry of the same intent reproduces the same effect with one provider call', async () => {
    const h = harness();
    const dto = intentDto();
    const first = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000021',
      dto,
    );
    const second = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000021',
      dto,
    );
    expect(second.effect_id).toBe(first.effect_id);
    expect(second.id).toBe(first.id);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
    expect(h.db.provider_intents.rows).toHaveLength(1);
  });

  it('the same intent with a different idempotency key or actor is a conflict, not a charge', async () => {
    const h = harness();
    const dto = intentDto();
    await h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000022', dto);
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000023', dto),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      h.intents.initiate(
        TENANT,
        h.scope,
        '99999999-9999-4999-8999-999999999999',
        'key-00000022',
        dto,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('a reused idempotency key on a new intent is a conflict', async () => {
    const h = harness({
      invoice: { total_amount: new Prisma.Decimal('3000.00') },
    });
    await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000024',
      intentDto(),
    );
    h.db.provider_intents.rows[0].reserved_amount = new Prisma.Decimal(
      '1000.00',
    );
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000024', intentDto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('concurrent initiations cannot over-reserve the obligation headroom', async () => {
    const h = harness();
    const a = h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000025',
      intentDto(),
    );
    const b = h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000026',
      intentDto(),
    );
    const results = await Promise.allSettled([a, b]);
    const ok = results.filter((r) => r.status === 'fulfilled');
    expect(ok).toHaveLength(1);
    const held = h.db.provider_intents.rows
      .filter((r) => r.state !== 'failed')
      .reduce(
        (s, r) => s.plus(r.reserved_amount as Prisma.Decimal),
        new Prisma.Decimal(0),
      );
    expect(held.lte('1500.00')).toBe(true);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('refuses a currency that differs from the admitted operation', async () => {
    const h = harness({ invoice: { currency: 'UGX' } });
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000027', intentDto()),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.initiateSpy).not.toHaveBeenCalled();
  });

  it('requires an Idempotency-Key header', async () => {
    const h = harness();
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, undefined, intentDto()),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('a timeout or thrown error stays indeterminate with the reservation retained', async () => {
    const h = harness({
      script: () => Promise.reject(new Error('socket hang up')),
    });
    const dto = intentDto();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000028',
      dto,
    );
    expect(res.state).toBe('indeterminate');
    expect(res.reserved_amount).toBe('1500.00');
    const retry = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000028',
      dto,
    );
    expect(retry.effect_id).toBe(res.effect_id);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('a proven no-effect rejection fails and releases the reservation', async () => {
    const h = harness({
      script: () => Promise.resolve({ kind: 'rejected_no_effect' }),
    });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000029',
      intentDto(),
    );
    expect(res.state).toBe('failed');
  });

  it('revoked school authority is refused before any provider contact', async () => {
    const h = harness({ grantedSchools: [] });
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000030',
      intentDto(),
    );
    expect(h.initiateSpy).not.toHaveBeenCalled();
    expect(res.state).toBe('failed');
  });

  it('writes an in-transaction audit fact with opaque ids only', async () => {
    const h = harness();
    await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000031',
      intentDto(),
    );
    const actions = h.db.audit_logs.rows.map((r) => r.action);
    expect(actions).toEqual([
      'payment.intent.reserved',
      'payment.intent.indeterminate',
    ]);
    for (const row of h.db.audit_logs.rows) {
      expect(row.school_id).toBe(SCHOOL);
      expect(row.changes).toBeUndefined();
      expect(Object.keys(row).some((k) => /amount|payer|student/.test(k))).toBe(
        false,
      );
    }
  });
});

describe('BP-PAYMENT-INITIATE-001 FR-025 one named operation and account with ZERO_OR_ONE charge', () => {
  it('BP-PAYMENT-INITIATE-001 FR-025 the provider sees only the server-derived effect for the admitted account, and a sibling-school, unadmitted-operation or fully paid obligation never reaches it', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000040',
      intentDto(),
    );
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
    const req = h.initiateSpy.mock.calls[0][0];
    expect(req).toMatchObject({
      amount: '1500.00',
      currency: 'KES',
      effect_id: res.effect_id,
    });
    expect(JSON.stringify(req)).toContain('acct-sandbox-001');
    expect(h.db.provider_intents.rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      catalogue_operation_id: 'sandbox.ke.collect.v1',
    });

    const sibling = harness({
      invoice: { students: { organization_id: SIBLING } },
    });
    await expect(
      sibling.intents.initiate(
        TENANT,
        sibling.scope,
        ACTOR,
        'key-00000041',
        intentDto(),
      ),
    ).rejects.toBeDefined();
    expect(sibling.initiateSpy).not.toHaveBeenCalled();
    expect(sibling.db.provider_intents.rows).toHaveLength(0);

    const unadmitted = harness();
    await expect(
      unadmitted.intents.initiate(
        TENANT,
        unadmitted.scope,
        ACTOR,
        'key-00000042',
        {
          ...intentDto(),
          catalogue_operation_id: 'other.op.v1',
        },
      ),
    ).rejects.toBeDefined();
    expect(unadmitted.initiateSpy).not.toHaveBeenCalled();

    const paid = harness({
      invoice: { amount_paid: new Prisma.Decimal('1500.00'), status: 'paid' },
    });
    await expect(
      paid.intents.initiate(
        TENANT,
        paid.scope,
        ACTOR,
        'key-00000043',
        intentDto(),
      ),
    ).rejects.toBeDefined();
    expect(paid.initiateSpy).not.toHaveBeenCalled();
    expect(paid.db.provider_intents.rows).toHaveLength(0);
  });
});
