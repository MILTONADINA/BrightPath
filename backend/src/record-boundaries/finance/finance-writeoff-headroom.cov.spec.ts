import { emptyObligationHeadroomTables } from '../../common/testing/empty-obligation-headroom.spec-helper';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  approvedWriteoffTotal,
  assertSettledBasis,
  assertWriteoffAdmissible,
  lockWriteoffObligation,
  writeoffHeadroom,
  type LockedWriteoffObligation,
} from './finance-writeoff-headroom.helper';
import { lockAndAssertInvoiceRelations } from '../../finance/finance-exact-relation-guard.helper';

jest.mock('../../finance/finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../finance/finance-organization-scope.helper', () => ({
  invoiceOrganizationWhere: jest.fn().mockReturnValue({ scoped: true }),
}));

const T = '11111111-1111-4111-8111-111111111111';
const I = '22222222-2222-4222-8222-222222222222';
const O = '33333333-3333-4333-8333-333333333333';
const scope = { tenantWide: false, organizationIds: [O] } as never;

const ob = (
  over: Partial<LockedWriteoffObligation> = {},
): LockedWriteoffObligation => ({
  invoiceId: I,
  studentId: 's',
  organizationId: O,
  currency: 'KES',
  totalAmount: new Prisma.Decimal('100'),
  amountPaid: new Prisma.Decimal('30'),
  status: 'sent',
  ...over,
});

describe('lockWriteoffObligation', () => {
  it('returns the fresh obligation scoped to tenant and leaf', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ students: { organization_id: O } })
      .mockResolvedValueOnce({
        id: I,
        student_id: 's',
        currency: 'kes',
        total_amount: '100',
        amount_paid: null,
        status: 'sent',
      });
    const tx = { invoices: { findFirst } };
    const res = await lockWriteoffObligation(tx as never, T, I, scope);
    expect(res.organizationId).toBe(O);
    expect(res.currency).toBe('KES');
    expect(res.amountPaid.toString()).toBe('0');
    expect(res.totalAmount.toString()).toBe('100');
    expect(lockAndAssertInvoiceRelations).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ tenantId: T, invoiceId: I }),
    );
    expect(findFirst.mock.calls[1][0].where.students).toEqual({
      is: { organization_id: O, tenant_id: T },
    });
  });

  it('refuses a tenant-wide scope or invisible invoice with a non-disclosing 404', async () => {
    const tx = {
      invoices: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ students: { organization_id: O } }),
      },
    };
    await expect(
      lockWriteoffObligation(tx as never, T, I, {
        tenantWide: true,
        organizationIds: [],
      } as never),
    ).rejects.toBeInstanceOf(DomainException);
    const none = { invoices: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(
      lockWriteoffObligation(none as never, T, I, scope),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('refuses when the fresh read vanishes after locking', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ students: { organization_id: O } })
      .mockResolvedValueOnce(null);
    await expect(
      lockWriteoffObligation({ invoices: { findFirst } } as never, T, I, scope),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('approved total and headroom', () => {
  it('sums approved write-offs, with and without exclusion', async () => {
    const q = jest
      .fn()
      .mockResolvedValueOnce([{ approved: '10.5' }])
      .mockResolvedValueOnce([]);
    const tx = { $queryRaw: q };
    expect(
      (await approvedWriteoffTotal(tx as never, ob(), T, 'w1')).toString(),
    ).toBe('10.5');
    expect(JSON.stringify(q.mock.calls[0][0].values)).toContain('w1');
    expect(
      (await approvedWriteoffTotal(tx as never, ob(), T, null)).toString(),
    ).toBe('0');
  });

  it('headroom = total - paid - approved', async () => {
    const tx = {
      ...emptyObligationHeadroomTables(),
      $queryRaw: jest.fn().mockResolvedValue([{ approved: '20' }]),
    };
    expect(
      (await writeoffHeadroom(tx as never, T, ob(), null)).toString(),
    ).toBe('50');
  });
});

const code = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    return ((e as DomainException).getResponse() as { code: string }).code;
  }
  return null;
};

describe('assertWriteoffAdmissible', () => {
  const D = (n: string) => new Prisma.Decimal(n);
  it('refuses non-owing statuses', () => {
    expect(
      code(() =>
        assertWriteoffAdmissible(
          ob({ status: 'cancelled' }),
          'KES',
          D('1'),
          D('10'),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT);
  });
  it('refuses a currency mismatch', () => {
    expect(
      code(() => assertWriteoffAdmissible(ob(), 'USD', D('1'), D('10'))),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CURRENCY_MISMATCH);
  });
  it('refuses zero or over-headroom amounts', () => {
    expect(
      code(() => assertWriteoffAdmissible(ob(), 'KES', D('0'), D('10'))),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM);
    expect(
      code(() => assertWriteoffAdmissible(ob(), 'KES', D('11'), D('10'))),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM);
    expect(
      code(() => assertWriteoffAdmissible(ob(), 'KES', D('10'), D('10'))),
    ).toBeNull();
  });
});

describe('assertSettledBasis', () => {
  const D = (n: string) => new Prisma.Decimal(n);
  it('refuses a moved settled amount or total', () => {
    expect(code(() => assertSettledBasis(ob(), D('31'), null))).toBe(
      ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT,
    );
    expect(code(() => assertSettledBasis(ob(), D('30'), D('99')))).toBe(
      ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT,
    );
    expect(code(() => assertSettledBasis(ob(), D('30'), D('100')))).toBeNull();
    expect(code(() => assertSettledBasis(ob(), D('30'), null))).toBeNull();
  });
});
