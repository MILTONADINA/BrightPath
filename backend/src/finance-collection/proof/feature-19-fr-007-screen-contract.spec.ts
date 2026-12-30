import { Prisma } from '@prisma/client';
import { toWaiverResponse } from '../finance-waiver-ledger.helper';
import { toDisputeResponse } from '../finance-dispute-ledger.helper';

/**
 * Feature 19 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009). The screens are
 * portal-owned and their states, keyboard operation and names are proved by
 * the portal collection FR-007 tests; this backend half proves the
 * locale-neutral data the screens render: money is an exact decimal string with its ISO 4217
 * code, and dates are ISO-8601, never a Western display format.
 */
describe('feature 19 FR-007 finance-collection screen contract (portal screens proved in the portal lane)', () => {
  it('feature 19 BP-GLOBAL-AC-008 FR-007 the screens are portal-owned and proved in apps/portal/src/pages/finance/collection (BP-GLOBAL-AC-008.FR-007.every-screen.test.tsx, FeeDraftsPage.fr-007.test.tsx); the backend data behind them: waiver and dispute views render money as exact decimal strings with a currency code and dates as ISO-8601', () => {
    const waiver = toWaiverResponse({
      id: 'w-1',
      invoice_id: 'i-1',
      amount: new Prisma.Decimal('1234.5'),
      currency: 'UGX',
      status: 'pending',
      version: 1,
    });
    expect(waiver).toMatchObject({ amount: '1234.50', currency: 'UGX' });
    const dispute = toDisputeResponse({
      id: 'd-1',
      payment_id: 'p-1',
      amount: new Prisma.Decimal('7'),
      currency: 'KES',
      status: 'open',
      version: 1,
      response_deadline: new Date('2027-03-04T00:00:00.000Z'),
    });
    expect(dispute).toMatchObject({
      amount: '7.00',
      currency: 'KES',
      response_deadline: '2027-03-04',
    });
    expect(typeof dispute.amount).toBe('string');
  });
});
