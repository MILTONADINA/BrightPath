import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LibraryReleaseGuard } from './library-release-gate.guard';
import { LibraryFineAppealsController } from './library-fine-appeals.controller';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import {
  AssessFineDto,
  PublishFinePolicyDto,
} from './dto/library-fine-appeal.dto';
import {
  ASSESSOR,
  LIBRARIAN,
  LOAN,
  LOSS,
  OTHER_LOAN,
  SCHOOL,
  STAFF_LOAN,
  TENANT,
  buildFineDb,
} from './library-fine-test-db.spec-helper';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

const INTENT_A = '8c000000-0000-4000-8000-000000000501';
const INTENT_B = '8c000000-0000-4000-8000-000000000502';
const INTENT_PUBLISH = '8c000000-0000-4000-8000-000000000511';

async function refusal(promise: Promise<unknown>) {
  const err: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  return err;
}

function codeOf(err: unknown): unknown {
  if (!(err instanceof DomainException)) return undefined;
  return (err.getResponse() as { code: string }).code;
}

/**
 * US-23.8 / BP-LIBRARY-FINE-ASSESS-001 (FR-015). A fine is an exact-money
 * obligation created only by the assessment route, bound to the school's
 * published policy version, the currency and the source, and to the remaining
 * headroom. Refusals are 422 with nothing written.
 */
describe('FR-015 fine assessment binds policy, currency, source and headroom and refuses otherwise', () => {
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

  it('FR-015 assessing with no published policy is refused 422 and writes no obligation', async () => {
    fake.policies.splice(0);
    const err = await refusal(
      service.assess(
        {
          loan_id: LOAN,
          amount: '10.00',
          currency: 'KES',
          intent_id: INTENT_A,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect(codeOf(err)).toBe(ErrorCode.LIBRARY_FINE_POLICY_NOT_PUBLISHED);
    expect(fake.fines).toHaveLength(0);
  });

  it('FR-015 a currency that differs from the policy currency is refused 422 and writes nothing', async () => {
    const err = await refusal(
      service.assess(
        {
          loan_id: LOAN,
          amount: '10.00',
          currency: 'USD',
          intent_id: INTENT_A,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect(codeOf(err)).toBe(ErrorCode.LIBRARY_FINE_CURRENCY_MISMATCH);
    expect(fake.fines).toHaveLength(0);
  });

  it('FR-015 an amount above the remaining headroom is refused with the remaining amount and writes nothing more', async () => {
    await service.assess(
      { loan_id: LOAN, amount: '70.00', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    const err = await refusal(
      service.assess(
        {
          loan_id: LOAN,
          amount: '40.00',
          currency: 'KES',
          intent_id: INTENT_B,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED,
      details: { remaining: '30.00' },
    });
    expect(fake.fines).toHaveLength(1);
  });

  it('FR-015 an in-headroom assessment creates exactly one obligation bound to policy, currency, source and assessor', async () => {
    const fine = await service.assess(
      { loan_id: LOAN, amount: '25.50', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    expect(fake.fines).toHaveLength(1);
    expect(fine).toMatchObject({
      amount: new Prisma.Decimal('25.50'),
      currency: 'KES',
      status: 'pending',
      policy_version_id: fake.policies[0].id,
      assessed_by: ASSESSOR,
      source_kind: 'loan',
      source_id: LOAN,
      student_id: 'student-us238',
    });
  });

  it('FR-015 a loss fact cannot mutate a balance; only the assessment route writes the fine for it', async () => {
    expect(fake.fines).toHaveLength(0);
    expect(fake.lossFacts).toHaveLength(1);
    const fine = await service.assess(
      { loss_id: LOSS, amount: '60.00', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );
    expect(fine).toMatchObject({ source_kind: 'loss', source_id: LOSS });
    expect(fake.fines).toHaveLength(1);
    expect(fake.lossFacts[0]).toMatchObject({ version: 1, event: 'recorded' });
  });

  it('BP-LIBRARY-FINE-ASSESS-001 FR-015 no policy, a currency mismatch and an exhausted headroom are each HTTP 422 and write no fine, obligation or loan change', async () => {
    const loanBefore = JSON.stringify(fake.loans);
    const base = { loan_id: LOAN, intent_id: INTENT_A };

    fake.policies.splice(0);
    const noPolicy = await refusal(
      service.assess(
        { ...base, amount: '5.00', currency: 'KES' },
        TENANT,
        ASSESSOR,
      ),
    );
    expect((noPolicy as DomainException).getStatus()).toBe(422);

    fake.policies.push({
      id: 'policy-fr015',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      currency: 'KES',
      max_amount_per_source: new Prisma.Decimal('10.00'),
      appeal_window_days: 14,
      late_appeal_rule: 'refuse',
    });
    const mismatch = await refusal(
      service.assess(
        { ...base, amount: '5.00', currency: 'USD' },
        TENANT,
        ASSESSOR,
      ),
    );
    expect((mismatch as DomainException).getStatus()).toBe(422);
    expect(codeOf(mismatch)).toBe(ErrorCode.LIBRARY_FINE_CURRENCY_MISMATCH);

    const overHeadroom = await refusal(
      service.assess(
        { ...base, amount: '10.01', currency: 'KES' },
        TENANT,
        ASSESSOR,
      ),
    );
    expect((overHeadroom as DomainException).getStatus()).toBe(422);
    expect(codeOf(overHeadroom)).toBe(ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED);

    expect(fake.fines).toHaveLength(0);
    expect(fake.obligations).toHaveLength(0);
    expect(JSON.stringify(fake.loans)).toBe(loanBefore);
  });

  it('BP-LIBRARY-FINE-ASSESS-001 US-23.8 a recorded loss is not mutated by assessment: exactly one pending fine and one obligation appear and the loan stays open to return', async () => {
    const lossBefore = JSON.stringify(fake.lossFacts);
    const loanBefore = JSON.stringify(fake.loans);

    const fine = await service.assess(
      { loss_id: LOSS, amount: '60.00', currency: 'KES', intent_id: INTENT_A },
      TENANT,
      ASSESSOR,
    );

    expect(fine).toMatchObject({
      status: 'pending',
      source_kind: 'loss',
      source_id: LOSS,
      currency: 'KES',
      policy_version_id: fake.policies[0].id,
    });
    expect(fake.fines).toHaveLength(1);
    expect(fake.obligations).toHaveLength(1);
    expect(JSON.stringify(fake.lossFacts)).toBe(lossBefore);
    expect(JSON.stringify(fake.loans)).toBe(loanBefore);
  });

  it('FR-015 a staff borrower is refused as an ineligible source and writes nothing', async () => {
    const err = await refusal(
      service.assess(
        {
          loan_id: STAFF_LOAN,
          amount: '5.00',
          currency: 'KES',
          intent_id: INTENT_A,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect(codeOf(err)).toBe(ErrorCode.LIBRARY_FINE_SOURCE_INELIGIBLE);
    expect(fake.fines).toHaveLength(0);
  });

  it('FR-015 a loan in another school reads as absent for the caller and writes nothing', async () => {
    fake.db.user_roles.findMany = async () => [
      { role: 'librarian', organization_id: SCHOOL },
    ];
    const err = await refusal(
      service.assess(
        {
          loan_id: OTHER_LOAN,
          amount: '5.00',
          currency: 'KES',
          intent_id: INTENT_A,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect(err).toBeInstanceOf(NotFoundException);
    expect(fake.fines).toHaveLength(0);
  });

  it('FR-015 the same intent replays the created obligation, and a different amount on that intent is a conflict', async () => {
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
    expect(fake.fines).toHaveLength(1);
    const conflict = await refusal(
      service.assess(
        {
          loan_id: LOAN,
          amount: '11.00',
          currency: 'KES',
          intent_id: INTENT_A,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect(conflict).toBeInstanceOf(ConflictException);
    expect(fake.fines).toHaveLength(1);
  });

  it('FR-015 publishing a policy derives the next version and a same-intent replay returns the first', async () => {
    const dto: PublishFinePolicyDto = {
      organization_id: SCHOOL,
      currency: 'KES',
      max_amount_per_source: '250.00',
      appeal_window_days: 7,
      late_appeal_rule: 'review',
      intent_id: INTENT_PUBLISH,
    };
    const published = await service.publishPolicy(dto, TENANT, LIBRARIAN);
    expect(published).toMatchObject({ version: 2, appeal_window_days: 7 });
    const replay = await service.publishPolicy(dto, TENANT, LIBRARIAN);
    expect(replay.id).toBe(published.id);
    expect(fake.policies).toHaveLength(2);
    const other = await refusal(
      service.publishPolicy(
        { ...dto, appeal_window_days: 8 },
        TENANT,
        LIBRARIAN,
      ),
    );
    expect(other).toBeInstanceOf(ConflictException);
    expect(fake.policies.map((p) => p.version)).toEqual([1, 2]);
  });

  it('FR-015 the assessment and publish routes sit behind the library release gate', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      LibraryFineAppealsController,
    ) as unknown[];
    expect(guards).toEqual(expect.arrayContaining([LibraryReleaseGuard]));
  });

  it('FR-015 an assessment with a zero amount, a lower-case currency or no intent is refused before any write', () => {
    const bad = plainToInstance(AssessFineDto, {
      loan_id: LOAN,
      amount: '0.00',
      currency: 'kes',
    });
    const props = validateSync(bad).map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining(['amount', 'currency', 'intent_id']),
    );
    expect(fake.fines).toHaveLength(0);
  });
});
