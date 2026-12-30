import { Prisma } from '@prisma/client';
import { asPrisma, matches } from '../common/testing/in-memory-where';
import {
  reserveEntitlementBeforeDispatch,
  UnresolvedPayoutEntitlementReserver,
} from './provider-operation-reservation.helper';
import type { EffectRow, IntentRow } from './provider-operation-store.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const WHEN = new Date('2026-12-08T12:00:00.000Z');

function intent(operation: string, amount: bigint): IntentRow {
  return {
    id: '55555555-5555-4555-8555-555555555555',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    operation,
    intent_id: '66666666-6666-4666-8666-666666666666',
    input_digest: 'synthetic-request-digest',
    state: 'REQUESTED',
    decision_id: '77777777-7777-4777-8777-777777777777',
    provider: 'mpesa',
    account_ref: 'synthetic-school-account',
    environment: 'SANDBOX',
    country: 'KE',
    amount_minor: amount,
    currency: 'KES',
    payer_id: ACTOR,
    recipient_ref: null,
    obligation_ref: INVOICE,
    requested_by: ACTOR,
    approved_by: null,
    version: 0,
    created_at: WHEN,
    updated_at: WHEN,
  };
}

const effect: EffectRow = {
  id: '88888888-8888-4888-8888-888888888888',
  intent_ref: '55555555-5555-4555-8555-555555555555',
  provider_ref: null,
  state: 'REQUESTED',
  version: 0,
};

function fixture(aidMinor: bigint, heldMinor = 0n) {
  const invoice = {
    id: INVOICE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
    total_amount: new Prisma.Decimal('100.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
  };
  const db = {
    $executeRaw: jest.fn(async () => 1),
    invoices: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          matches(invoice, where) ? invoice : null,
      ),
    },
    provider_operation_reservations: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () =>
        heldMinor === 0n ? [] : [{ amount_minor: heldMinor }],
      ),
      create: jest.fn(async () => ({ id: 'synthetic-reservation' })),
    },
    aid_credits: {
      groupBy: jest.fn(async () => [
        { currency: 'KES', _sum: { amount_minor: aidMinor } },
      ]),
    },
    ledger_allocations: {
      aggregate: jest.fn(async () => ({ _sum: { amount: null } })),
    },
    ledger_adjustments: {
      aggregate: jest.fn(async () => ({ _sum: { amount: null } })),
    },
    finance_waivers: {
      aggregate: jest.fn(async () => ({ _sum: { amount: null } })),
    },
  };
  return {
    db,
    reserve: (operation: string, amount: bigint) =>
      reserveEntitlementBeforeDispatch(
        asPrisma(db),
        new UnresolvedPayoutEntitlementReserver(),
        intent(operation, amount),
        effect,
      ),
  };
}

// PR #863 / SEC-026 sibling: feature-75 provider reservations use a separate,
// aid-blind headroom equation. Exercise the real reservation, not a mocked gate.
// This unit proof does not invoke an adapter or assert current profile admission.
describe('B65-C3 provider reservations must share aid-consumed obligation headroom', () => {
  it.each(['PROMPT', 'MANDATE'])(
    'refuses %s above the remaining 20.00 after aid',
    async (operation) => {
      const f = fixture(8000n);
      const verdict = await f.reserve(operation, 2100n);
      expect({
        verdict,
        writes: f.db.provider_operation_reservations.create.mock.calls.length,
      }).toEqual({
        verdict: {
          outcome: 'deny',
          reason: 'obligation_headroom_insufficient',
        },
        writes: 0,
      });
    },
  );

  it('control: exact remaining headroom remains reservable', async () => {
    const f = fixture(8000n);
    await expect(f.reserve('PROMPT', 2000n)).resolves.toEqual({
      outcome: 'reserved',
      reservationId: 'synthetic-reservation',
    });
    expect(f.db.$executeRaw).toHaveBeenCalledTimes(1);
    expect(f.db.provider_operation_reservations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        obligation_ref: INVOICE,
        amount_minor: 2000n,
      }),
      select: { id: true },
    });
  });

  it('control: existing provider holds still reduce the separate reservation budget', async () => {
    const f = fixture(0n, 8000n);
    await expect(f.reserve('PROMPT', 2100n)).resolves.toEqual({
      outcome: 'deny',
      reason: 'obligation_headroom_insufficient',
    });
    expect(f.db.provider_operation_reservations.create).not.toHaveBeenCalled();
  });
});
