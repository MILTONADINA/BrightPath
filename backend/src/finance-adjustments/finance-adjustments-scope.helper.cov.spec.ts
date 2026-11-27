import { ErrorCode } from '../common/errors/error-codes';
import { assertObligationMatches } from './finance-adjustments-scope.helper';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'a',
  operationId: 'op',
};

const db = (invoice: unknown) => ({
  invoices: { findFirst: jest.fn().mockResolvedValue(invoice) },
});

describe('assertObligationMatches', () => {
  const ok = { student_id: 'stu-1', currency: 'usd', status: 'issued' };

  it('looks the invoice up inside the tenant and leaf, excluding deleted rows', async () => {
    const d = db(ok);
    await expect(
      assertObligationMatches(d as never, P as never, 'inv-1', 'stu-1', 'USD'),
    ).resolves.toBeUndefined();
    expect(d.invoices.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'inv-1',
        tenant_id: 'ten-1',
        organization_id: 'org-1',
        deleted_at: null,
      },
      select: { student_id: true, currency: true, status: true },
    });
  });

  it('hides an invoice outside the scope', async () => {
    await expect(
      assertObligationMatches(
        db(null) as never,
        P as never,
        'x',
        'stu-1',
        'USD',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
  });

  it('refuses a different learner', async () => {
    await expect(
      assertObligationMatches(
        db({ ...ok, student_id: 'stu-2' }) as never,
        P as never,
        'inv-1',
        'stu-1',
        'USD',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SCOPE_MISMATCH });
  });

  it('refuses a missing or different currency', async () => {
    for (const currency of [null, 'eur']) {
      await expect(
        assertObligationMatches(
          db({ ...ok, currency }) as never,
          P as never,
          'inv-1',
          'stu-1',
          'USD',
        ),
      ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CURRENCY_MISMATCH });
    }
  });

  it.each(['draft', 'cancelled', 'void', 'voided'])(
    'refuses an obligation that is %s',
    async (status) => {
      await expect(
        assertObligationMatches(
          db({ ...ok, status }) as never,
          P as never,
          'inv-1',
          'stu-1',
          'USD',
        ),
      ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });
    },
  );
});
