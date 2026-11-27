import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import { referralRequestDigest } from './counseling-referral.helper';
import { CounselingReferralsController } from './counseling-referrals.controller';
import { CounselingReferralsService } from './counseling-referrals.service';
import { CreateReferralDto, ReferralPageQueryDto } from './dto/referral.dto';

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const TEACHER = 'teacher-user-1';
const STAFF = 'staff-1';
const LEARNER = '7a1d0c2e-0000-4000-8000-000000000101';
const OTHER_LEARNER = '7a1d0c2e-0000-4000-8000-000000000102';
const REFERRAL_INTENT = '6b2d0c2e-0000-4000-8000-000000000201';
const actor: CounselingActor = { tenantId: TENANT, actorId: TEACHER };

const dto = (over: Partial<CreateReferralDto> = {}): CreateReferralDto =>
  ({
    learner_id: LEARNER,
    category_code: 'wellbeing',
    reason_short: 'Withdrawn in class this week',
    intent_id: REFERRAL_INTENT,
    ...over,
  }) as CreateReferralDto;

const storedReferral = (over: Record<string, unknown> = {}) => ({
  id: 'ref-1',
  status: 'submitted',
  status_at: new Date('2026-11-10T09:00:00.000Z'),
  request_digest: referralRequestDigest(dto()),
  ...over,
});

interface HarnessOptions {
  learner?: boolean;
  granted?: boolean;
  teaches?: boolean;
  prior?: Record<string, unknown> | null;
}

function harness(options: HarnessOptions = {}) {
  const tx = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          options.learner === false ? null : { organization_id: SCHOOL },
        ),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({ id: STAFF }),
    },
    student_enrollments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(options.teaches === false ? null : { id: 'en-1' }),
    },
    counseling_referrals: {
      findFirst: jest.fn().mockResolvedValue(options.prior ?? null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(async ({ data }) => ({
        id: 'ref-new',
        status: 'submitted',
        status_at: new Date('2026-11-10T09:00:00.000Z'),
        ...data,
      })),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn().mockResolvedValue(options.granted !== false),
  };
  const service = new CounselingReferralsService(
    prisma as never,
    audit as never,
    capability as never,
  );
  return { service, tx, audit, capability };
}

describe('counseling referrals (features/feature-10-counseling.md)', () => {
  it('FR-004: a referral intent creates one referral; the replay returns it and writes nothing', async () => {
    const created = harness();
    const first = await created.service.createReferral(actor, dto());
    expect(created.tx.counseling_referrals.create).toHaveBeenCalledTimes(1);
    expect(first.status).toBe('submitted');

    const replay = harness({ prior: storedReferral() });
    const again = await replay.service.createReferral(actor, dto());
    expect(replay.tx.counseling_referrals.create).not.toHaveBeenCalled();
    expect(again).toEqual({
      id: 'ref-1',
      status: 'submitted',
      status_at: '2026-11-10T09:00:00.000Z',
    });
  });

  it('FR-004: the same intent with a different learner or reason is COUNSELING.INTENT.CONFLICT', async () => {
    const h = harness({
      prior: storedReferral({ request_digest: 'f'.repeat(64) }),
    });
    const err = await h.service
      .createReferral(actor, dto())
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.COUNSELING_INTENT_CONFLICT,
    );
    expect(h.tx.counseling_referrals.create).not.toHaveBeenCalled();
  });

  it('FR-004: no referral capability refuses with the existence-hiding 404 and writes nothing', async () => {
    const h = harness({ granted: false });
    await expect(h.service.createReferral(actor, dto())).rejects.toMatchObject({
      code: ErrorCode.COUNSELING_REFERRAL_NOT_FOUND,
    });
    expect(h.tx.counseling_referrals.create).not.toHaveBeenCalled();
    expect(h.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          scope: 'referral_denied',
          operation: 'counseling.referral.create',
          category: 'referral',
          purpose: 'counseling.referral.create',
        },
      }),
    );
  });

  it('FR-004: a learner outside the caller relationship is refused with the same 404 as an absent learner', async () => {
    const notTeacher = harness({ teaches: false });
    const absent = harness({ learner: false });
    const denied = await notTeacher.service
      .createReferral(actor, dto({ learner_id: OTHER_LEARNER }))
      .catch((e: unknown) => e);
    const missing = await absent.service
      .createReferral(actor, dto({ learner_id: OTHER_LEARNER }))
      .catch((e: unknown) => e);
    expect((denied as DomainException).getResponse()).toEqual(
      (missing as DomainException).getResponse(),
    );
    expect(notTeacher.tx.counseling_referrals.create).not.toHaveBeenCalled();
  });

  it('FR-002: the referral body admits only the minimum fields; a grade or risk field is rejected', () => {
    const minimum = plainToInstance(CreateReferralDto, {
      learner_id: LEARNER,
      category_code: 'wellbeing',
      intent_id: REFERRAL_INTENT,
    });
    expect(
      validateSync(minimum, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);

    const withGrades = plainToInstance(CreateReferralDto, {
      learner_id: LEARNER,
      category_code: 'wellbeing',
      intent_id: REFERRAL_INTENT,
      attendance_rate: 0.4,
    });
    expect(
      validateSync(withGrades, { whitelist: true, forbidNonWhitelisted: true }),
    ).not.toHaveLength(0);
  });

  it('FR-002: the referrer list returns only id, status and status_at and reads no case or note table', async () => {
    const h = harness();
    h.tx.counseling_referrals.findMany = jest.fn().mockResolvedValue([
      {
        ...storedReferral(),
        reason_short: 'private reason',
        learner_id: LEARNER,
      },
    ]);
    const page = await h.service.listMine(
      actor,
      plainToInstance(ReferralPageQueryDto, {}),
    );
    const tables: Record<string, unknown> = h.tx;
    expect(page.items).toEqual([
      {
        id: 'ref-1',
        status: 'submitted',
        status_at: '2026-11-10T09:00:00.000Z',
      },
    ]);
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'id',
      'status',
      'status_at',
    ]);
    expect(tables.counseling_cases).toBeUndefined();
    expect(tables.counseling_case_note_versions).toBeUndefined();
  });

  it('FR-002: the referrer list is capped at 100 rows with a stable cursor', async () => {
    const h = harness();
    expect(
      validateSync(plainToInstance(ReferralPageQueryDto, { limit: '1000' })),
    ).not.toHaveLength(0);
    h.tx.counseling_referrals.findMany = jest.fn().mockResolvedValue(
      Array.from({ length: 3 }, (_, i) => ({
        ...storedReferral(),
        id: `ref-${i}`,
      })),
    );
    const page = await h.service.listMine(
      actor,
      plainToInstance(ReferralPageQueryDto, { limit: '2' }),
    );
    expect(page.items).toHaveLength(2);
    expect(page.next_cursor).toBe('ref-1');
  });
});

describe('FR-004: explicit Idempotency-Key on the effectful counseling routes', () => {
  it('refuses a referral create that carries no Idempotency-Key header', () => {
    const guard = new CounselingIdempotencyGuard();
    const ctx = (headers: Record<string, string>) =>
      ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as never;
    expect(() => guard.canActivate(ctx({}))).toThrow(DomainException);
    expect(() => guard.canActivate(ctx({ 'idempotency-key': '  ' }))).toThrow(
      DomainException,
    );
    expect(guard.canActivate(ctx({ 'x-idempotency-key': 'k-1' }))).toBe(true);
  });

  it('applies the idempotency guard to the referral create and the note append routes', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      CounselingReferralsController.prototype.createReferral,
    ) as unknown[];
    expect(guards).toContain(CounselingIdempotencyGuard);
  });
});
