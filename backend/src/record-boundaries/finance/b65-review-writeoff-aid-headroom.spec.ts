import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { asPrisma } from '../../common/testing/in-memory-where';
import {
  assertSettledBasis,
  assertWriteoffAdmissible,
  writeoffHeadroom,
  type LockedWriteoffObligation,
} from './finance-writeoff-headroom.helper';
import { isWriteoffProfileApproved } from './finance-writeoff-policy.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';
const obligation: LockedWriteoffObligation = {
  invoiceId: INVOICE,
  studentId: '44444444-4444-4444-8444-444444444444',
  organizationId: SCHOOL,
  currency: 'KES',
  totalAmount: new Prisma.Decimal('100.00'),
  amountPaid: new Prisma.Decimal('0.00'),
  status: 'pending',
};

function database(aidMinor: bigint) {
  const aid = {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    obligation_id: INVOICE,
    currency: 'KES',
    amount_minor: aidMinor,
  };
  return {
    // The existing SQL reads only approved write-offs (none in this fixture).
    $queryRaw: jest.fn(async (sql: Prisma.Sql) => {
      if (!sql.sql.includes('FROM public.finance_writeoffs')) {
        throw new Error('Unexpected SQL in write-off fixture');
      }
      return [{ approved: '0.00' }];
    }),
    aid_credits: {
      groupBy: jest.fn(async () => [
        { currency: aid.currency, _sum: { amount_minor: aid.amount_minor } },
      ]),
      findMany: jest.fn(async () => [aid]),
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
}

// PR #863 / SEC-026 sibling. Invoke the actual unit boundary used by both
// prepareWriteoff and approveWriteoff, without mocking its headroom verdict.
// Profile AND policy currently contain this path; no live write-off is claimed.
describe('B65-C2 write-off headroom must count committed aid', () => {
  it('refuses spending the same obligation value after an 80.00 aid credit', async () => {
    const db = database(8000n);
    const headroom = await writeoffHeadroom(
      asPrisma(db),
      TENANT,
      obligation,
      null,
    );
    // Aid deliberately leaves the legacy paid/total basis unchanged, so this
    // current optimistic-concurrency check cannot compensate for omitted aid.
    expect(() =>
      assertSettledBasis(
        obligation,
        obligation.amountPaid,
        obligation.totalAmount,
      ),
    ).not.toThrow();
    let refusal: string | null = null;
    try {
      assertWriteoffAdmissible(
        obligation,
        'KES',
        new Prisma.Decimal('21.00'),
        headroom,
      );
    } catch (error) {
      if (!(error instanceof DomainException)) throw error;
      refusal = error.code;
    }
    expect({ headroom: headroom.toFixed(2), refusal }).toEqual({
      headroom: '20.00',
      refusal: ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM,
    });
  });

  it('control: an obligation with no aid retains its exact unpaid headroom', async () => {
    const headroom = await writeoffHeadroom(
      asPrisma(database(0n)),
      TENANT,
      obligation,
      null,
    );
    expect(headroom.toFixed(2)).toBe('100.00');
    expect(() =>
      assertWriteoffAdmissible(
        obligation,
        'KES',
        new Prisma.Decimal('100.00'),
        headroom,
      ),
    ).not.toThrow();
  });

  it('control: the shipped profile still contains write-offs', () => {
    expect(isWriteoffProfileApproved()).toBe(false);
  });
});
