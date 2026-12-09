/**
 * Test double for the obligation-headroom reads (ledger allocations, credits,
 * waivers, aid) of an obligation that carries none. Spread into a fake
 * transaction so it answers the shared headroom computation with empty sums.
 */
import type { PrismaService } from '../../prisma/prisma.service';

const emptySum = {
  aggregate: () => Promise.resolve({ _sum: { amount: null } }),
};

export const emptyObligationHeadroomTables = () => ({
  ledger_allocations: emptySum,
  ledger_adjustments: emptySum,
  finance_waivers: emptySum,
  aid_credits: { groupBy: () => Promise.resolve([]) },
});

/**
 * Same headroom tables, but the obligation carries committed aid (integer
 * minor units in `currency`), so a spec can prove a charge is bounded by what
 * the payer still owes AFTER aid (INV-MONEY-043).
 */
export const committedAidHeadroomTables = (
  currency: string,
  amountMinor: bigint,
) => ({
  ...emptyObligationHeadroomTables(),
  aid_credits: {
    groupBy: () =>
      Promise.resolve([{ currency, _sum: { amount_minor: amountMinor } }]),
  },
});

/** Typed spies for specs that pass a real client/transaction surface. */
export function mockObligationHeadroom(
  prisma: PrismaService,
  currency = 'KES',
  amountMinor = 0n,
): void {
  const empty = {
    _count: undefined,
    _avg: undefined,
    _min: undefined,
    _max: undefined,
  };
  jest.spyOn(prisma.ledger_allocations, 'aggregate').mockResolvedValue({
    ...empty,
    _sum: { amount: null },
  });
  jest.spyOn(prisma.ledger_adjustments, 'aggregate').mockResolvedValue({
    ...empty,
    _sum: { amount: null, version: null },
  });
  jest.spyOn(prisma.finance_waivers, 'aggregate').mockResolvedValue({
    ...empty,
    _sum: { amount: null, version: null },
  });
  jest.spyOn(prisma.aid_credits, 'groupBy').mockResolvedValue(
    amountMinor === 0n
      ? []
      : [
          {
            id: 'aid-1',
            tenant_id: 't1',
            organization_id: 'school-1',
            decision_id: 'decision-1',
            obligation_id: 'inv-1',
            amount_minor: amountMinor,
            currency,
            applied_by: 'actor-1',
            intent_id: 'intent-1',
            request_digest: 'digest',
            created_at: new Date(0),
            ...empty,
            _sum: { amount_minor: amountMinor },
          },
        ],
  );
}
