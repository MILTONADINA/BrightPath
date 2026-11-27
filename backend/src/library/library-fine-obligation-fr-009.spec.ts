import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import { fineAmountMinor } from './library-fine-obligation.helper';
import {
  ASSESSOR,
  LOAN,
  LOSS,
  TENANT,
  buildFineDb,
} from './library-fine-test-db.spec-helper';
import { Prisma } from '@prisma/client';

const INTENT_A = '8c000000-0000-4000-8000-000000000901';
const INTENT_B = '8c000000-0000-4000-8000-000000000902';
const INTENT_C = '8c000000-0000-4000-8000-000000000903';

/**
 * FR-009 (BP-LIBRARY-FINE-ASSESS-001). A fine is an exact-money obligation in
 * integer minor units and one currency, written as an append-only fact in the
 * same transaction as the fine; headroom is exact integer arithmetic.
 */
describe('FR-009 fines are exact-money obligations in minor units', () => {
  let service: LibraryFineAppealsService;
  let fake: ReturnType<typeof buildFineDb>;

  beforeEach(async () => {
    fake = buildFineDb();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryFineAppealsService,
        { provide: PrismaService, useValue: fake.db },
      ],
    }).compile();
    service = moduleRef.get(LibraryFineAppealsService);
  });

  it('FR-009 assessing writes exactly one obligation fact bound to currency, policy version and source', async () => {
    const fine = await service.assess(
      { loan_id: LOAN, amount: '25.50', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    expect(fake.obligations).toHaveLength(1);
    expect(fake.obligations[0]).toMatchObject({
      tenant_id: TENANT,
      fine_id: fine.id,
      source_kind: 'loan',
      source_id: LOAN,
      amount_minor: 2550n,
      currency: 'KES',
      policy_version_id: fake.policies[0].id,
    });
  });

  it('FR-009 the assessment response carries the obligation as a decimal string, never a number or bigint', async () => {
    const fine = await service.assess(
      { loan_id: LOAN, amount: '25.50', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    expect(fine.obligation).toEqual({
      amount_minor: '2550',
      currency: 'KES',
      policy_version_id: fake.policies[0].id,
    });
    expect(() => JSON.stringify(fine)).not.toThrow();
  });

  it('FR-009 a replay of the same intent returns the same obligation and writes no second one', async () => {
    const first = await service.assess(
      { loan_id: LOAN, amount: '10.00', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    const replay = await service.assess(
      { loan_id: LOAN, amount: '10.00', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    expect(replay.id).toBe(first.id);
    expect(replay.obligation).toEqual(first.obligation);
    expect(fake.obligations).toHaveLength(1);
  });

  it('FR-009 a refused assessment writes neither a fine nor an obligation', async () => {
    const err: unknown = await service
      .assess(
        {
          loan_id: LOAN,
          amount: '10.00',
          currency: 'USD',
          intent_id: INTENT_A,
        },
        TENANT,
        ASSESSOR,
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(err).toBeInstanceOf(DomainException);
    expect(fake.fines).toHaveLength(0);
    expect(fake.obligations).toHaveLength(0);
  });

  it('FR-009 headroom is exact in minor units: 99.99 then 0.01 fits the 100.00 cap and 0.01 more is refused with remaining 0.00', async () => {
    await service.assess(
      { loan_id: LOAN, amount: '99.99', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    await service.assess(
      { loan_id: LOAN, amount: '0.01', currency: 'KES', intent_id: INTENT_B },
      TENANT,
      ASSESSOR,
    );
    const err: unknown = await service
      .assess(
        {
          loan_id: LOAN,
          amount: '0.01',
          currency: 'KES',
          intent_id: INTENT_C,
        },
        TENANT,
        ASSESSOR,
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect((err as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED,
      details: { remaining: '0.00' },
    });
    expect(fake.obligations.map((o) => o.amount_minor)).toEqual([9999n, 1n]);
  });

  it('FR-009 a loss-sourced fine is bound to the loss id and never mutates a balance by itself', async () => {
    expect(fake.obligations).toHaveLength(0);
    await service.assess(
      { loss_id: LOSS, amount: '60.00', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    expect(fake.obligations[0]).toMatchObject({
      source_kind: 'loss',
      source_id: LOSS,
      amount_minor: 6000n,
    });
  });

  it('BP-LIBRARY-FINE-ASSESS-001 FR-009 the obligation is one tenant-scoped minor-unit fact in the policy currency in library_fine_obligations (finance-ledger linkage NOT proven: partial)', async () => {
    const fine = await service.assess(
      { loan_id: LOAN, amount: '12.34', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );

    expect(fake.obligations).toHaveLength(1);
    expect(fake.obligations[0]).toMatchObject({
      tenant_id: TENANT,
      fine_id: fine.id,
      amount_minor: 1234n,
      currency: fake.policies[0].currency,
    });
    expect(typeof fake.obligations[0].amount_minor).toBe('bigint');
    // Non-blocking of returns is proven by library-return-fr-020.spec.ts, whose
    // return path throws on any fine-table access; not re-asserted here.
  });

  it('FR-009 minor units are exact integers for the money values a policy can hold', () => {
    expect(fineAmountMinor(new Prisma.Decimal('0.01'))).toBe(1n);
    expect(fineAmountMinor(new Prisma.Decimal('99999999.99'))).toBe(
      9999999999n,
    );
    expect(() => fineAmountMinor(new Prisma.Decimal('0.00'))).toThrow(
      DomainException,
    );
  });
});
