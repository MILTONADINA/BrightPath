import {
  assertSponsorProjectsNoObligations,
  decimalString,
  evaluatePayerObligationItems,
} from './learner-relationship-payer-items.helper';

describe('payer obligation items', () => {
  it('keeps the sponsor projection closed and preserves exact decimals', () => {
    expect(() => assertSponsorProjectsNoObligations()).not.toThrow();
    expect(decimalString(null)).toBeNull();
    expect(decimalString(undefined)).toBeNull();
    expect(decimalString('10.00')).toBe('10.00');
    expect(decimalString({ toString: () => '3.50' })).toBe('3.50');
    expect(decimalString(4)).toBeNull();
  });

  it('refuses an unknown invoice the same way as one outside the payer school', () => {
    const at = new Date('2026-06-01T00:00:00.000Z');
    const view = evaluatePayerObligationItems({
      at,
      tenantOrganizationIds: ['org-1'],
      parties: [{ party_type: 'guardian', party_id: 'g-1' }],
      relationships: [],
      invoices: [],
      enrolments: [],
      requestedInvoiceIds: ['inv-missing'],
    } as never);
    expect(view.items).toEqual([]);
    expect(view.refusals).toEqual([{ invoice_id: 'inv-missing', reason: 'not_delegated' }]);
  });
});
