/**
 * Test double for the obligation-headroom reads (ledger allocations, credits,
 * waivers, aid) of an obligation that carries none. Spread into a fake
 * transaction so it answers the shared headroom computation with empty sums.
 */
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
