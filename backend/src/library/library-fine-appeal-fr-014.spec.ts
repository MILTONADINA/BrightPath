import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import {
  ASSESSOR,
  LIBRARIAN,
  LOAN,
  REVIEWER,
  TENANT,
  buildFineDb,
  localDayOffset,
} from './library-fine-test-db.spec-helper';

const ASSESS_INTENT = '8c000000-0000-4000-8000-000000000101';
const FILE_INTENT = '8c000000-0000-4000-8000-000000000201';
const FILE_INTENT_B = '8c000000-0000-4000-8000-000000000202';
const DECIDE_INTENT = '8c000000-0000-4000-8000-000000000301';
const DECIDE_INTENT_B = '8c000000-0000-4000-8000-000000000302';
const LEGACY_FINE = '8c000000-0000-4000-8000-000000000401';

async function refusalCode(promise: Promise<unknown>): Promise<unknown> {
  const err: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  if (!(err instanceof DomainException)) return err;
  return (err.getResponse() as { code: string }).code;
}

/**
 * US-23.8 / BP-LIBRARY-FINE-APPEAL-001 (FR-014). A fine dispute is recorded and
 * resolved by a reasoned review. The window comes from the fine's bound policy
 * version; the reviewer must not be the assessor or the appellant.
 */
describe('FR-014 fine appeals are timed by the bound policy and reviewed by a distinct reviewer', () => {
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

  /** Assesses a fine under the published policy as the assessor, optionally backdated. */
  async function assessFine(amount = '40.00', assessedDaysAgo = 0) {
    const fine = await service.assess(
      { loan_id: LOAN, amount, currency: 'KES', intent_id: ASSESS_INTENT },
      TENANT,
      ASSESSOR,
    );
    if (assessedDaysAgo > 0) {
      const row = fake.fines.find((r) => r.id === fine.id);
      if (row) row.assessed_on = localDayOffset(assessedDaysAgo);
    }
    return fine;
  }

  it('FR-014 a timely appeal disputes the fine, keeps its amount and is not collectable while open', async () => {
    const fine = await assessFine();
    const appeal = await service.fileAppeal(
      fine.id,
      { reason: 'Book was returned on time', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    expect(appeal).toMatchObject({ timely: true, status: 'open' });
    expect(fake.fines[0]).toMatchObject({
      status: 'disputed',
      amount: new Prisma.Decimal('40.00'),
    });
    expect(fake.appeals[0]).toMatchObject({
      filed_by: LIBRARIAN,
      disputed_amount: new Prisma.Decimal('40.00'),
    });
  });

  it('FR-014 a late appeal under the refuse rule is refused with a coded error and writes nothing', async () => {
    const fine = await assessFine('40.00', 30);
    const code = await refusalCode(
      service.fileAppeal(
        fine.id,
        { reason: 'late', intent_id: FILE_INTENT },
        TENANT,
        LIBRARIAN,
      ),
    );
    expect(code).toBe(ErrorCode.LIBRARY_APPEAL_WINDOW_CLOSED);
    expect(fake.appeals).toHaveLength(0);
    expect(fake.fines[0]).toMatchObject({ status: 'pending' });
  });

  it('FR-014 a late appeal under the review rule is accepted for review and marked untimely', async () => {
    fake.policies[0].late_appeal_rule = 'review';
    const fine = await assessFine('40.00', 30);
    const appeal = await service.fileAppeal(
      fine.id,
      { reason: 'late but documented', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    expect(appeal).toMatchObject({ timely: false, status: 'open' });
    expect(fake.fines[0]).toMatchObject({ status: 'disputed' });
  });

  it('FR-014 a legacy fine with no policy binding has no window and cannot be appealed', async () => {
    fake.fines.push({
      id: LEGACY_FINE,
      tenant_id: TENANT,
      borrowing_id: LOAN,
      student_id: 'student-us238',
      amount: new Prisma.Decimal('12.00'),
      status: 'pending',
      policy_version_id: null,
      assessed_on: null,
      library_borrowings: {
        library_books: { organization_id: 'org-us238-s1' },
        library_copies: null,
      },
    });
    const code = await refusalCode(
      service.fileAppeal(
        LEGACY_FINE,
        { reason: 'legacy', intent_id: FILE_INTENT },
        TENANT,
        LIBRARIAN,
      ),
    );
    expect(code).toBe(ErrorCode.LIBRARY_FINE_POLICY_UNBOUND);
    expect(fake.appeals).toHaveLength(0);
  });

  it('FR-014 a second appeal on the same fine is refused, and the same intent replays the first appeal', async () => {
    const fine = await assessFine();
    const first = await service.fileAppeal(
      fine.id,
      { reason: 'first', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    const replay = await service.fileAppeal(
      fine.id,
      { reason: 'first', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    expect(replay.id).toBe(first.id);
    const code = await refusalCode(
      service.fileAppeal(
        fine.id,
        { reason: 'second', intent_id: FILE_INTENT_B },
        TENANT,
        LIBRARIAN,
      ),
    );
    expect(code).toBe(ErrorCode.LIBRARY_FINE_NOT_PENDING);
    expect(fake.appeals).toHaveLength(1);
  });

  it('FR-014 the assessor and the appellant cannot decide the appeal, and a refused decision changes nothing', async () => {
    const fine = await assessFine();
    const appeal = await service.fileAppeal(
      fine.id,
      { reason: 'dispute', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    await expect(
      service.decideAppeal(
        appeal.id,
        { outcome: 'upheld', reason: 'self review', intent_id: DECIDE_INTENT },
        TENANT,
        ASSESSOR,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.decideAppeal(
        appeal.id,
        {
          outcome: 'reversed',
          reason: 'self review',
          intent_id: DECIDE_INTENT_B,
        },
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.appeals[0]).toMatchObject({ status: 'open' });
    expect(fake.fines[0]).toMatchObject({ status: 'disputed' });
  });

  it('FR-014 a distinct reviewer upholding the appeal returns the fine to pending, and a decision is written once', async () => {
    const fine = await assessFine();
    const appeal = await service.fileAppeal(
      fine.id,
      { reason: 'dispute', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    const decision = await service.decideAppeal(
      appeal.id,
      {
        outcome: 'upheld',
        reason: 'policy applied correctly',
        intent_id: DECIDE_INTENT,
      },
      TENANT,
      REVIEWER,
    );
    expect(decision).toMatchObject({ status: 'upheld', decided_by: REVIEWER });
    expect(fake.fines[0]).toMatchObject({ status: 'pending' });
    expect(fake.corrections).toHaveLength(0);
    const code = await refusalCode(
      service.decideAppeal(
        appeal.id,
        {
          outcome: 'reversed',
          reason: 'changed mind',
          intent_id: DECIDE_INTENT_B,
        },
        TENANT,
        REVIEWER,
      ),
    );
    expect(code).toBe(ErrorCode.LIBRARY_APPEAL_NOT_OPEN);
  });

  it('BP-LIBRARY-FINE-APPEAL-001 US-23.8 a timely appeal preserves the disputed value as non-collectable and a reversal by a distinct reviewer records the reasoned decision and appends one compensating negative obligation correction', async () => {
    const fine = await assessFine('40.00', 13);
    const appeal = await service.fileAppeal(
      fine.id,
      { reason: 'Returned on time', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    expect(appeal).toMatchObject({
      timely: true,
      disputed_amount: new Prisma.Decimal('40.00'),
    });
    expect(fake.fines[0]).toMatchObject({
      status: 'disputed',
      amount: new Prisma.Decimal('40.00'),
    });

    await service.decideAppeal(
      appeal.id,
      {
        outcome: 'reversed',
        reason: 'Not chargeable',
        intent_id: DECIDE_INTENT,
      },
      TENANT,
      REVIEWER,
    );

    expect(fake.appeals[0]).toMatchObject({
      status: 'reversed',
      decided_by: REVIEWER,
      decision_reason: 'Not chargeable',
      disputed_amount: new Prisma.Decimal('40.00'),
    });
    expect(fake.fines[0]).toMatchObject({
      status: 'reversed',
      amount: new Prisma.Decimal('40.00'),
    });
    // The original obligation fact is retained untouched; the reversal appends
    // its negative as one correction bound to the appeal and the same currency.
    expect(fake.obligations).toHaveLength(1);
    expect(fake.obligations[0]).toMatchObject({ amount_minor: 4000n });
    expect(fake.corrections).toHaveLength(1);
    expect(fake.corrections[0]).toMatchObject({
      tenant_id: TENANT,
      obligation_id: fake.obligations[0].id,
      appeal_id: appeal.id,
      kind: 'reversal',
      amount_minor: -4000n,
      currency: 'KES',
      reason: 'Not chargeable',
      created_by: REVIEWER,
    });
  });

  it('BP-LIBRARY-FINE-APPEAL-001 FR-014 the window end comes from the bound policy version, not a code default: 14 days is timely on day 14 and late on day 15, and a 3 day policy flips day 5', async () => {
    const onDay14 = await assessFine('10.00', 14);
    await expect(
      service.fileAppeal(
        onDay14.id,
        { reason: 'edge', intent_id: FILE_INTENT },
        TENANT,
        LIBRARIAN,
      ),
    ).resolves.toMatchObject({ timely: true });

    fake.fines.splice(0);
    fake.appeals.splice(0);
    fake.obligations.splice(0);
    const onDay15 = await service.assess(
      {
        loan_id: LOAN,
        amount: '10.00',
        currency: 'KES',
        intent_id: FILE_INTENT_B,
      },
      TENANT,
      ASSESSOR,
    );
    fake.fines.find((r) => r.id === onDay15.id)!.assessed_on =
      localDayOffset(15);
    expect(
      await refusalCode(
        service.fileAppeal(
          onDay15.id,
          { reason: 'late', intent_id: DECIDE_INTENT },
          TENANT,
          LIBRARIAN,
        ),
      ),
    ).toBe(ErrorCode.LIBRARY_APPEAL_WINDOW_CLOSED);

    fake.policies[0].appeal_window_days = 3;
    fake.fines.find((r) => r.id === onDay15.id)!.assessed_on =
      localDayOffset(5);
    expect(
      await refusalCode(
        service.fileAppeal(
          onDay15.id,
          { reason: 'late under 3d', intent_id: DECIDE_INTENT_B },
          TENANT,
          LIBRARIAN,
        ),
      ),
    ).toBe(ErrorCode.LIBRARY_APPEAL_WINDOW_CLOSED);
    expect(fake.appeals).toHaveLength(0);
  });

  it('FR-014 a reversal releases the fine from collection and keeps its amount and policy binding', async () => {
    const fine = await assessFine();
    const appeal = await service.fileAppeal(
      fine.id,
      { reason: 'dispute', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    await service.decideAppeal(
      appeal.id,
      {
        outcome: 'reversed',
        reason: 'not chargeable',
        intent_id: DECIDE_INTENT,
      },
      TENANT,
      REVIEWER,
    );
    expect(fake.fines[0]).toMatchObject({
      status: 'reversed',
      policy_version_id: fake.policies[0].id,
      amount: new Prisma.Decimal('40.00'),
    });
  });
});
