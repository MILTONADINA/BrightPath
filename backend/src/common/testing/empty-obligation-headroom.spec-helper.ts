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
