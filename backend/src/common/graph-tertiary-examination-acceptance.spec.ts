import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { ConflictException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import * as policy from './graph-tertiary-examination-policy-helper';
import { universityTestContext } from '../university/university-test-context.spec-helper';
import { UniversityExamsService } from '../university/university-exams.service';
import { UniversityExamPeriodLifecycleService } from '../university/university-exam-period-lifecycle.service';
import { UniversityExamDecisionsService } from '../university/university-exam-decisions.service';
import { UniversityExamAttemptsService } from '../university/university-exam-attempts.service';
import { UniversityExamComponentsService } from '../university/university-exam-components.service';
import { UniversityExamScheduleVersionService } from '../university/university-exam-schedule-version.service';
import { UniversityExamSeatsService } from '../university/university-exam-seats.service';
import { UniversityExamInvigilatorLifecycleService } from '../university/university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorReplaceService } from '../university/university-exam-invigilator-replace.service';
import { UniversityExamSlipsService } from '../university/university-exam-slips.service';
import { UniversityExamArrangementsService } from '../university/university-exam-arrangements.service';
import { UniversityExamEligibilityPolicyService } from '../university/university-exam-eligibility-policy.service';
import { UniversityExamEligibilityService } from '../university/university-exam-eligibility.service';
import { UniversityExamSeatPlansService } from '../university/university-exam-seat-plans.service';
import { UniversityExamModeCustodyService } from '../university/university-exam-mode-custody.service';
import { UniversityExamResultsPublishService } from '../university/university-exam-results-publish.service';
import { UniversityExamResultDecisionsService } from '../university/university-exam-result-decisions.service';
import { UniversityExamIntegrityService } from '../university/university-exam-integrity.service';
import { UniversityExamAccommodationService } from '../university/university-exam-accommodation.service';
import { UniversityExamReportsSittingsService } from '../university/university-exam-reports-sittings.service';
import { UniversityExamViewsService } from '../university/university-exam-views.service';
import { buildExamSchedule } from '../university/university-exam-schedule.helper';
import { localWallTimeToInstant } from '../university/university-exam-venue-safety.helper';
import { seatPlanDigest } from '../university/university-exam-seat-plan.helper';
import {
  CreateExamRegistrationDto,
  CreateExamTimetableDto,
} from '../university/dto/university-exams.dto';
import { RecordEligibilityPolicyDto } from '../university/dto/university-exam-eligibility.dto';
import {
  reviewTertiaryExamSchemaScope,
  describeTertiaryExamRelations,
  tertiaryExamActivationReview,
  TERTIARY_EXAM_ADVERSE_SUITE,
} from '../university/tertiary-examination.helper';

/**
 * BPB-TERTIARY-EXAMINATION D5 acceptance. Each case drives the REAL university
 * exam services end to end for its scenario against a mocked Prisma (the same
 * double style as the *.service.spec.ts files), and checks the D2 verdict
 * agrees with what the service did. Schedule publication uses a commit-on-
 * success transaction double, so a rollback leaves no committed row.
 *
 * Honest scope: the exam relations are tenant-only until FR-002 is unblocked
 * (no leaf-school key), and every route stays disabled behind the deny-all
 * capability grant; these cases prove service behaviour, not activation.
 */

type Row = Record<string, any>;

const TENANT = 'tenant-1';
const USER = '33333333-3333-4333-8333-333333333333';
const TZ = 'Africa/Lusaka';
const PERIOD = '00000000-0000-4000-8000-0000000000a1';
const OFFERING = '00000000-0000-4000-8000-0000000000a2';
const REG = '00000000-0000-4000-8000-0000000000a3';
const REG_2 = '00000000-0000-4000-8000-0000000000a4';
const SLOT = '00000000-0000-4000-8000-0000000000a5';
const SLOT_2 = '00000000-0000-4000-8000-0000000000a6';
const VENUE = '00000000-0000-4000-8000-0000000000a7';
const STUDENT = '00000000-0000-4000-8000-0000000000a8';
const STAFF = '00000000-0000-4000-8000-0000000000a9';
const intent = (n: number) =>
  `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
const context = universityTestContext(TENANT, USER);
const db = (prisma: unknown) => prisma as PrismaService;
const p2002 = () => Object.assign(new Error('unique'), { code: 'P2002' });

const EXAM_DAY = '2026-11-20';
const START = localWallTimeToInstant(EXAM_DAY, '09:00:00', TZ);
const END = localWallTimeToInstant(EXAM_DAY, '11:00:00', TZ);

function canonicalSlot(id: string, overrides: Row = {}): Row {
  return {
    id,
    tenant_id: TENANT,
    exam_venue_id: null,
    exam_date: new Date(`${EXAM_DAY}T00:00:00.000Z`),
    start_time: new Date('1970-01-01T09:00:00.000Z'),
    end_time: new Date('1970-01-01T11:00:00.000Z'),
    school_timezone: TZ,
    calendar_id: 'gregorian',
    start_instant: START,
    end_instant: END,
    published_at: null,
    published_by: null,
    exam_mode: 'written',
    ...overrides,
  };
}

const evidenceRow = (kind: string, overrides: Row = {}): Row => ({
  evidence_kind: kind,
  valid_from: new Date(START.getTime() - 86_400_000),
  valid_until: new Date(END.getTime() + 86_400_000),
  withdrawn_at: null,
  ...overrides,
});
const ALL_EVIDENCE = [
  'accessibility',
  'safety_inspection',
  'power',
  'equipment',
];

interface ScheduleOptions {
  timezone?: string;
  venue?: Row | null;
  evidence?: Row[];
  profiles?: string[];
  invigilators?: string[];
  failAudit?: boolean;
}

/**
 * Stateful schedule-publication double. Writes inside $transaction are staged
 * and only reach `committed` when the callback resolves; a thrown error
 * discards them, which is what the database does on rollback.
 */
function scheduleWorld(slots: Row[], opts: ScheduleOptions = {}) {
  const world = { committed: [] as Row[], staged: [] as Row[] };
  const stage = (table: string) =>
    jest.fn((args: { data: Row | Row[] }) => {
      const rows = Array.isArray(args.data) ? args.data : [args.data];
      rows.forEach((data) => world.staged.push({ table, ...data }));
      return Promise.resolve(
        table === 'versions'
          ? { id: 'version-1', ...(args.data as Row) }
          : { count: rows.length },
      );
    });
  const tx = {
    tenants: {
      findFirst: jest.fn().mockResolvedValue({ timezone: opts.timezone ?? TZ }),
    },
    university_exam_timetable: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(where.published_at ? [] : slots),
      ),
      updateMany: jest.fn(() => {
        world.staged.push({ table: 'slots_published', count: slots.length });
        return Promise.resolve({ count: slots.length });
      }),
    },
    university_exam_venues: {
      findFirst: jest.fn().mockResolvedValue(opts.venue ?? null),
    },
    university_exam_venue_evidence: {
      groupBy: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          [
            ...new Set(
              (opts.evidence ?? [])
                .filter(
                  (e) =>
                    e.withdrawn_at === null &&
                    e.valid_from.getTime() <= where.valid_from.lte.getTime() &&
                    e.valid_until.getTime() >=
                      where.valid_until.gte.getTime() &&
                    where.evidence_kind.in.includes(e.evidence_kind),
                )
                .map((e) => e.evidence_kind),
            ),
          ].map((evidence_kind) => ({ evidence_kind })),
        ),
      ),
    },
    university_exam_invigilators: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          (opts.invigilators ?? []).map((s) => ({ staff_id: s })),
        ),
    },
    staff: {
      findMany: jest
        .fn()
        .mockResolvedValue((opts.invigilators ?? []).map((id) => ({ id }))),
    },
    university_exam_mode_custody_profiles: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          (opts.profiles ?? ['written']).includes(where.exam_mode)
            ? { id: `profile-${where.exam_mode}` }
            : null,
        ),
      ),
    },
    university_exam_schedule_versions: {
      findFirst: jest.fn(() => {
        const versions = world.committed.filter((r) => r.table === 'versions');
        return Promise.resolve(
          versions.length ? { version_number: versions.length } : null,
        );
      }),
      create: stage('versions'),
    },
    university_exam_schedule_version_slots: { createMany: stage('members') },
    university_exam_publication_notifications: {
      createMany: stage('notifications'),
    },
    security_audit_log: {
      create: opts.failAudit
        ? jest.fn().mockRejectedValue(new Error('audit write failed'))
        : stage('audit'),
    },
  };
  const prisma = {
    university_exam_schedule_versions: {
      findFirst: jest.fn(({ where }: { where: Row }) => {
        const version = world.committed.find(
          (r) => r.table === 'versions' && r.intent_id === where.intent_id,
        );
        if (!version) return Promise.resolve(null);
        return Promise.resolve({
          id: 'version-1',
          version_number: version.version_number,
          slot_count: version.slot_count,
          slots: world.committed
            .filter((r) => r.table === 'members')
            .map((r) => ({ timetable_id: r.timetable_id })),
        });
      }),
    },
    university_exam_publication_notifications: { createMany: jest.fn() },
    $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) => {
      world.staged = [];
      try {
        const result = await fn(tx);
        world.committed.push(...world.staged);
        return result;
      } finally {
        world.staged = [];
      }
    }),
  };
  const service = new UniversityExamScheduleVersionService(db(prisma));
  const publish = (slotIds: string[], n: number) =>
    service.publishVersion(context, {
      slot_ids: slotIds,
      intent_id: intent(n),
    });
  return { world, tx, prisma, service, publish };
}

/** Stateful seat-reservation double with the database unique indexes. */
function seatWorld() {
  const seats: Row[] = [];
  const prisma = {
    university_exam_timetable: {
      findFirst: jest.fn().mockResolvedValue({
        id: SLOT,
        exam_period_id: PERIOD,
        exam_venue_id: VENUE,
        published_at: new Date('2026-11-01T00:00:00.000Z'),
      }),
    },
    university_exam_venues: {
      findFirst: jest.fn().mockResolvedValue({ capacity: 30, is_active: true }),
    },
    university_exam_registrations: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ exam_period_id: PERIOD, status: 'approved' }),
    },
    university_exam_seat_reservations: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          seats.find((s) => s.intent_id === where.intent_id) ?? null,
        ),
      ),
      findMany: jest.fn(() => Promise.resolve([...seats])),
      count: jest.fn(() => Promise.resolve(seats.length)),
      create: jest.fn(({ data }: { data: Row }) => {
        const clash = seats.some(
          (s) =>
            s.intent_id === data.intent_id ||
            (s.timetable_id === data.timetable_id &&
              (s.seat_number === data.seat_number ||
                s.registration_id === data.registration_id)),
        );
        if (clash) return Promise.reject(p2002());
        seats.push({ ...data });
        return Promise.resolve({ ...data });
      }),
    },
  };
  return { seats, prisma, service: new UniversityExamSeatsService(db(prisma)) };
}

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe('BPB-TERTIARY-EXAMINATION acceptance', () => {
  it('BP-BLUEPRINT-0558-AC-001 Written exam approved; oral, digital or practical sitting stays gated', async () => {
    const prisma = {
      university_exam_periods: {
        findFirst: jest.fn().mockResolvedValue({
          id: PERIOD,
          semester_id: null,
          start_date: null,
          end_date: null,
        }),
      },
      university_exam_mode_activations: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.exam_mode === 'written'
              ? {
                  exam_mode: 'written',
                  status: 'approved',
                  activation_version: 1,
                }
              : null,
          ),
        ),
      },
      university_exam_timetable: { create: jest.fn() },
    };
    const service = new UniversityExamsService(db(prisma));
    const dto = (exam_mode: string) =>
      ({
        exam_period_id: PERIOD,
        course_offering_id: OFFERING,
        exam_date: EXAM_DAY,
        start_time: '09:00',
        end_time: '11:00',
        exam_mode,
      }) as CreateExamTimetableDto;

    for (const mode of ['oral', 'digital', 'practical']) {
      await expect(
        service.createTimetableEntry(context, dto(mode)),
      ).rejects.toThrow(`Exam mode ${mode} is not approved for this tenant`);
      // The gate read ONLY the requested mode: no written approval was borrowed.
      expect(
        prisma.university_exam_mode_activations.findFirst,
      ).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, exam_mode: mode },
        }),
      );
      expect(
        policy.examModeEnabled(mode, [
          { exam_mode: 'written', status: 'approved', activation_version: 1 },
        ]).allowed,
      ).toBe(false);
    }
    expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();

    // Written passes the mode gate (any later refusal is not a mode refusal).
    const written = await service
      .createTimetableEntry(context, dto('written'))
      .catch((error: Error) => error);
    expect(String((written as Error)?.message ?? '')).not.toContain(
      'is not approved',
    );

    // An approved alternative still binds its own custody profile at publication.
    const oral = scheduleWorld([canonicalSlot(SLOT, { exam_mode: 'oral' })], {
      profiles: ['written'],
    });
    const refusal = await oral.publish([SLOT], 1).catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(ErrorCode.POLICY_MISSING);
    expect(oral.world.committed).toEqual([]);
  });

  it('BP-BLUEPRINT-0559-AC-001 Tenant-only foreign keys or created_at as a deadline are rejected in review', () => {
    const schema = readFileSync(
      resolve(__dirname, '../../prisma/schema.prisma'),
      'utf8',
    );
    const relations = describeTertiaryExamRelations(schema);
    expect(relations.length).toBeGreaterThan(20);
    const review = reviewTertiaryExamSchemaScope(schema);
    // Honest: the current university_exam_* relations are tenant-only until
    // FR-002 is unblocked, so the review rejects them.
    expect(review.safe).toBe(false);
    const leafless = new Set(
      review.violations
        .filter((v) => v.kind === 'MISSING_LEAF_SCHOOL_SCOPE')
        .map((v) => v.relation),
    );
    for (const r of relations) {
      expect(leafless.has(r.relation)).toBe(
        !r.columns.includes('organization_id'),
      );
    }
    expect(leafless.has('university_exam_registrations')).toBe(true);
    expect(
      review.violations.some(
        (v) =>
          v.relation === 'university_exam_registrations' &&
          v.kind === 'TENANT_ONLY_FOREIGN_KEY',
      ),
    ).toBe(true);
    expect(
      review.violations.some(
        (v) =>
          v.relation === 'university_exam_venue_evidence' &&
          v.kind === 'MISSING_VERSION_PROVENANCE',
      ),
    ).toBe(true);
    // A registration deadline derived from created_at is rejected as well.
    const registrations = relations.find(
      (r) => r.relation === 'university_exam_registrations',
    ) as policy.ExamRelationDescriptor;
    const createdAtDeadline = policy.examSchemaScopeSafe([
      { ...registrations, registrationDeadlineFrom: 'created_at' },
    ]);
    expect(createdAtDeadline.violations.map((v) => v.kind)).toContain(
      'CREATED_AT_DEADLINE',
    );
  });

  it('BP-BLUEPRINT-0560-AC-001 Registration at, before and after window boundaries follows the explicit policy', async () => {
    const OPENS = new Date('2026-11-01T06:00:00.000Z');
    const CLOSES = new Date('2026-11-30T06:00:00.000Z');
    const period: Row = {
      id: PERIOD,
      status: 'published',
      version: 2,
      window_opens_at: OPENS,
      window_closes_at: CLOSES,
      window_start_inclusive: true,
      window_end_inclusive: false,
    };
    const prisma = {
      university_exam_periods: {
        findFirst: jest.fn().mockResolvedValue(period),
      },
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      university_exam_registrations: {
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
    };
    const service = new UniversityExamsService(db(prisma));
    const dto = {
      exam_period_id: PERIOD,
      course_registration_id: OFFERING,
    } as CreateExamRegistrationDto;
    const at = async (instant: Date) => {
      jest.useFakeTimers().setSystemTime(instant);
      return service.createRegistration(context, dto);
    };

    const opened = (await at(OPENS)) as Row;
    expect(opened).toMatchObject({
      status: 'pending',
      period_version: 2,
      registered_instant: OPENS,
      clock_timezone: TZ,
      clock_source: 'server_utc',
    });
    await expect(at(new Date(OPENS.getTime() - 1))).rejects.toThrow(
      'Registration is outside the exam period window',
    );
    await expect(at(CLOSES)).rejects.toThrow(
      'Registration is outside the exam period window',
    );
    await expect(at(new Date(CLOSES.getTime() - 1))).resolves.toBeDefined();
    expect(
      policy.registrationWindowState(period as never, CLOSES, TZ).state,
    ).toBe('closed');

    period.status = 'draft';
    await expect(at(OPENS)).rejects.toThrow(
      'Exam period is not open for registration',
    );
    expect(prisma.university_exam_registrations.create).toHaveBeenCalledTimes(
      2,
    );

    // Supersession keeps the prior published window and drafts a new version.
    jest.useRealTimers();
    const lifecycle = {
      university_exam_periods: {
        findFirst: jest.fn().mockResolvedValue({
          ...period,
          status: 'published',
          semester_id: null,
          name: 'Nov',
          start_date: null,
          end_date: null,
          period_key: 'nov',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(lifecycle)),
    };
    const superseded = (await new UniversityExamPeriodLifecycleService(
      db(lifecycle),
    ).supersede(context, PERIOD, {
      window_opens_at: '2026-12-01T06:00:00.000Z',
      window_closes_at: '2026-12-10T06:00:00.000Z',
    } as never)) as Row;
    expect(lifecycle.university_exam_periods.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: PERIOD, tenant_id: TENANT, status: 'published' },
        data: expect.objectContaining({ status: 'superseded' }),
      }),
    );
    expect(superseded).toMatchObject({
      status: 'draft',
      version: 3,
      window_start_inclusive: true,
      window_end_inclusive: false,
    });
  });

  it('BP-BLUEPRINT-0561-AC-001 Payment flag or diagnosis cannot be attached to a registration', async () => {
    const errors = await validate(
      plainToInstance(CreateExamRegistrationDto, {
        exam_period_id: PERIOD,
        course_registration_id: OFFERING,
        payment_flag: 'paid',
        diagnosis: 'clinical-code',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'diagnosis',
      'payment_flag',
    ]);

    const prisma = {
      university_exam_periods: {
        findFirst: jest.fn().mockResolvedValue({
          id: PERIOD,
          status: 'published',
          version: 1,
          window_opens_at: new Date('2020-01-01T00:00:00.000Z'),
          window_closes_at: new Date('2099-01-01T00:00:00.000Z'),
          window_start_inclusive: true,
          window_end_inclusive: false,
        }),
      },
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      university_exam_registrations: {
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
    };
    // Even if a smuggled field reached the service, the write names its columns.
    await new UniversityExamsService(db(prisma)).createRegistration(context, {
      exam_period_id: PERIOD,
      course_registration_id: OFFERING,
      payment_flag: 'paid',
      diagnosis: 'clinical-code',
    } as never);
    const written =
      prisma.university_exam_registrations.create.mock.calls[0][0].data;
    expect(written).not.toHaveProperty('payment_flag');
    expect(written).not.toHaveProperty('diagnosis');
    expect(written.status).toBe('pending');

    // Approval writes only the registration CAS and its decision row: no
    // attendance, settlement, custody or result table exists on this double.
    const decisions = {
      university_exam_registrations: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: REG, status: 'registered' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      university_exam_registration_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(decisions)),
    };
    const service = new UniversityExamDecisionsService(db(decisions));
    const decided = (await service.recordDecision(context, REG, {
      to_status: 'approved',
      reason: 'Eligible',
      intent_id: intent(1),
    })) as Row;
    expect(decided).toMatchObject({
      from_status: 'pending',
      to_status: 'approved',
    });
    await expect(
      service.recordDecision(context, REG, {
        to_status: 'paid',
        reason: 'Fee cleared',
        intent_id: intent(2),
      } as never),
    ).rejects.toThrow(ConflictException);
  });

  it('BP-BLUEPRINT-0562-AC-001 Repeated attempt request deduplicates the original while an authorised supplementary attempt is preserved', async () => {
    const attempts: Row[] = [];
    const prisma: Row = {
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue({ id: REG, status: 'approved' }),
      },
      university_exam_attempts: {
        findFirst: jest.fn(({ where }: { where: Row }) => {
          if (where.intent_id) {
            return Promise.resolve(
              attempts.find((a) => a.intent_id === where.intent_id) ?? null,
            );
          }
          const own = attempts.filter(
            (a) => a.registration_id === where.registration_id,
          );
          const max = own.reduce((m, a) => Math.max(m, a.attempt_no), 0);
          return Promise.resolve(max ? { attempt_no: max } : null);
        }),
        create: jest.fn(({ data }: { data: Row }) => {
          attempts.push({ ...data });
          return Promise.resolve({ ...data });
        }),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const service = new UniversityExamAttemptsService(db(prisma));
    const body = {
      attempt_kind: 'supplementary' as const,
      reason: 'Board',
      intent_id: intent(1),
    };

    const first = (await service.recordAttempt(context, REG, body)) as Row;
    const replay = (await service.recordAttempt(context, REG, body)) as Row;
    expect(first.attempt_no).toBe(2);
    expect(replay).toEqual(first);
    expect(prisma.university_exam_attempts.create).toHaveBeenCalledTimes(1);

    const retake = (await service.recordAttempt(context, REG, {
      ...body,
      attempt_kind: 'retake',
      intent_id: intent(2),
    })) as Row;
    expect(retake.attempt_no).toBe(3);
    expect(attempts.map((a) => a.attempt_kind)).toEqual([
      'supplementary',
      'retake',
    ]);
    await expect(
      service.recordAttempt(context, REG, { ...body, attempt_kind: 'retake' }),
    ).rejects.toThrow('intent_id was already used for another attempt');
    expect(
      policy.attemptIdentity(
        { ...body, registration_id: REG, registration_status: 'approved' },
        attempts as never,
      ),
    ).toEqual({ outcome: 'replay', attempt_no: 2 });

    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
    });
    await expect(
      service.recordAttempt(context, REG, { ...body, intent_id: intent(3) }),
    ).rejects.toThrow('A supplementary attempt needs an approved registration');
    expect(attempts).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0563-AC-001 Mismatched offering scope or interval is rejected before publication; later reference changes revalidate', async () => {
    const scope = {
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      semesters: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ academic_year_id: 'ay-1', semester_number: 1 }),
      },
      course_offerings: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ academic_year_id: 'ay-1', semester: 2 }),
      },
    };
    await expect(
      buildExamSchedule(
        db(scope),
        TENANT,
        {
          course_offering_id: OFFERING,
          exam_date: EXAM_DAY,
          start_time: '09:00',
          end_time: '11:00',
        },
        { semester_id: 'sem-1', start_date: null, end_date: null },
      ),
    ).rejects.toThrow(
      'Course offering is outside the exam period academic scope',
    );
    await expect(
      buildExamSchedule(
        db(scope),
        TENANT,
        {
          course_offering_id: OFFERING,
          exam_date: EXAM_DAY,
          start_time: '11:00',
          end_time: '09:00',
        },
        { semester_id: null, start_date: null, end_date: null },
      ),
    ).rejects.toThrow('Scheduled interval must end after it starts');

    // School timezone changed after drafting: publication revalidates and refuses.
    const moved = scheduleWorld([canonicalSlot(SLOT)], {
      timezone: 'Africa/Nairobi',
    });
    await expect(moved.publish([SLOT], 1)).rejects.toThrow(
      'School timezone or calendar changed after drafting; slot is stale',
    );
    expect(moved.world.committed).toEqual([]);

    const skewed = scheduleWorld([
      canonicalSlot(SLOT, { end_instant: new Date(END.getTime() + 60_000) }),
    ]);
    await expect(skewed.publish([SLOT], 2)).rejects.toThrow(
      'Canonical interval no longer matches the slot',
    );
    expect(skewed.world.committed).toEqual([]);

    const current = scheduleWorld([canonicalSlot(SLOT)]);
    await expect(current.publish([SLOT], 3)).resolves.toMatchObject({
      schedule_version: 1,
      replayed: false,
    });
  });

  it('BP-BLUEPRINT-0564-AC-001 Two legitimate components publish; an accidental replay is deduplicated', async () => {
    const components: Row[] = [];
    const prisma = {
      university_exam_periods: {
        findFirst: jest.fn().mockResolvedValue({ id: PERIOD }),
      },
      course_offerings: {
        findFirst: jest.fn().mockResolvedValue({ id: OFFERING }),
      },
      university_exam_components: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            components.find((c) => c.intent_id === where.intent_id) ?? null,
          ),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          const duplicate = components.some(
            (c) =>
              c.exam_period_id === data.exam_period_id &&
              c.course_offering_id === data.course_offering_id &&
              c.component_key === data.component_key,
          );
          if (duplicate) return Promise.reject(p2002());
          components.push({ ...data });
          return Promise.resolve({ ...data });
        }),
      },
    };
    const service = new UniversityExamComponentsService(db(prisma));
    const body = (key: string, n: number) => ({
      exam_period_id: PERIOD,
      course_offering_id: OFFERING,
      component_key: key,
      name: key,
      intent_id: intent(n),
    });
    await service.createComponent(context, body('theory', 1));
    await service.createComponent(context, body('practical', 2));
    expect(components.map((c) => c.component_key)).toEqual([
      'theory',
      'practical',
    ]);

    const replay = (await service.createComponent(
      context,
      body('theory', 1),
    )) as Row;
    expect(replay.component_key).toBe('theory');
    expect(prisma.university_exam_components.create).toHaveBeenCalledTimes(2);

    await expect(
      service.createComponent(context, body('theory', 3)),
    ).rejects.toThrow(
      'This component key already exists for the course and period',
    );
    expect(components).toHaveLength(2);
    expect(
      policy.componentIdentity(body('theory', 3), components as never).outcome,
    ).toBe('duplicate');
  });

  it('BP-BLUEPRINT-0565-AC-001 Venue without current safety and accessibility approval is unschedulable', async () => {
    const venue = { id: VENUE, capacity: 400, is_active: true };
    const slot = canonicalSlot(SLOT, { exam_venue_id: VENUE });
    const missingSafety = scheduleWorld([slot], {
      venue,
      evidence: ALL_EVIDENCE.filter((k) => k !== 'safety_inspection').map((k) =>
        evidenceRow(k),
      ),
    });
    await expect(missingSafety.publish([SLOT], 1)).rejects.toThrow(
      'Exam venue lacks current evidence for: safety_inspection',
    );
    expect(missingSafety.world.committed).toEqual([]);

    const withdrawn = scheduleWorld([slot], {
      venue,
      evidence: ALL_EVIDENCE.map((k) =>
        evidenceRow(
          k,
          k === 'accessibility' ? { withdrawn_at: new Date() } : {},
        ),
      ),
    });
    await expect(withdrawn.publish([SLOT], 2)).rejects.toThrow(
      'Exam venue lacks current evidence for: accessibility',
    );
    expect(withdrawn.world.committed).toEqual([]);

    const admitted = scheduleWorld([slot], {
      venue,
      evidence: ALL_EVIDENCE.map((k) => evidenceRow(k)),
    });
    await expect(admitted.publish([SLOT], 3)).resolves.toMatchObject({
      slot_count: 1,
    });
    expect(
      policy.venueSchedulable(
        { ...venue, evidence: [], session_start: START, session_end: END },
        START,
      ).allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0566-AC-001 Racing seat allocation with matching counts cannot duplicate or over-seat', async () => {
    const { seats, service } = seatWorld();
    await service.reserveSeat(context, SLOT, {
      registration_id: REG,
      seat_number: 5,
      intent_id: intent(1),
    });
    // A racing writer with the same aggregate count picks the same seat.
    await expect(
      service.reserveSeat(context, SLOT, {
        registration_id: REG_2,
        seat_number: 5,
        intent_id: intent(2),
      }),
    ).rejects.toThrow('Candidate or seat is already reserved for this session');
    // The same learner cannot hold a second seat.
    await expect(
      service.reserveSeat(context, SLOT, {
        registration_id: REG,
        seat_number: 6,
        intent_id: intent(3),
      }),
    ).rejects.toThrow('Candidate or seat is already reserved for this session');
    // A replay returns the original reservation.
    await expect(
      service.reserveSeat(context, SLOT, {
        registration_id: REG,
        seat_number: 5,
        intent_id: intent(1),
      }),
    ).resolves.toMatchObject({ seat_number: 5, registration_id: REG });
    await expect(
      service.reserveSeat(context, SLOT, {
        registration_id: REG_2,
        seat_number: 31,
        intent_id: intent(4),
      }),
    ).rejects.toThrow('Seat is outside the venue capacity');

    const listed = await service.listSeats(context, SLOT);
    expect(seats).toHaveLength(1);
    expect(listed.students_allocated).toBe(listed.seats.length);
  });

  it('BP-BLUEPRINT-0567-AC-001 Invigilator replacement follows the lifecycle with expired authority refused', async () => {
    const row = {
      id: 'inv-1',
      tenant_id: TENANT,
      tertiary_exam_timetable_id: SLOT,
      staff_id: STAFF,
      exam_venue_id: null,
      lifecycle_status: 'assigned',
      lifecycle_version: 2,
      replaces_invigilator_id: null,
    };
    const prisma: Row = {
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      university_exam_invigilators: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(where.staff_id ? null : row),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
      university_exam_invigilator_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
      university_exam_invigilator_policies: {
        findFirst: jest.fn().mockResolvedValue({
          policy_version: 1,
          acknowledgment_required: true,
        }),
      },
      university_exam_invigilator_acknowledgments: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const lifecycle = new UniversityExamInvigilatorLifecycleService(db(prisma));
    const replace = new UniversityExamInvigilatorReplaceService(
      db(prisma),
      lifecycle,
    );
    const body = {
      expected_version: 2,
      replacement_staff_id: '00000000-0000-4000-8000-0000000000b1',
      reason: 'Illness',
      intent_id: intent(1),
    };

    await expect(replace.replace(context, 'inv-1', body)).rejects.toThrow(
      'Replacement staff authority is not current for this tenant',
    );
    prisma.staff.findFirst.mockResolvedValue({ id: body.replacement_staff_id });
    await expect(replace.replace(context, 'inv-1', body)).rejects.toThrow(
      'Replacement invigilator has no acknowledgment under the policy; replacement refused',
    );
    // History preserved: nothing moved and no transition was appended.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_invigilators.updateMany,
    ).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_invigilator_transitions.create,
    ).not.toHaveBeenCalled();

    await expect(
      replace.replace(context, 'inv-1', { ...body, expected_version: 1 }),
    ).rejects.toThrow(
      'Invigilator assignment changed; re-read it before transitioning',
    );

    prisma.university_exam_invigilator_acknowledgments.findFirst.mockResolvedValue(
      {
        id: 'ack-1',
      },
    );
    const done = (await replace.replace(context, 'inv-1', body)) as Row;
    expect(done.replaced).toMatchObject({
      operation: 'replace',
      from_status: 'assigned',
      to_status: 'replaced',
      base_version: 2,
      resulting_version: 3,
      clock_timezone: TZ,
    });
    expect(done.replacement).toMatchObject({
      lifecycle_status: 'assigned',
      replaces_invigilator_id: 'inv-1',
    });
  });

  it('BP-BLUEPRINT-0568-AC-001 Rollback before commit leaves nothing visible; outage after commit never republishes', async () => {
    const failing = scheduleWorld([canonicalSlot(SLOT)], {
      invigilators: [STAFF],
      failAudit: true,
    });
    await expect(failing.publish([SLOT], 1)).rejects.toThrow(
      'audit write failed',
    );
    expect(failing.world.committed).toEqual([]);
    expect(
      failing.prisma.university_exam_publication_notifications.createMany,
    ).not.toHaveBeenCalled();
    expect(
      policy.publicationOutcome(
        { committed: false },
        { status: 'not_attempted' },
      ),
    ).toMatchObject({ publication: 'none', dispatchable: false });

    const world = scheduleWorld([canonicalSlot(SLOT)], {
      invigilators: [STAFF],
    });
    const published = await world.publish([SLOT], 1);
    expect(published).toMatchObject({ schedule_version: 1, replayed: false });
    // Provider outage after commit: retry is a replay, never a second publication.
    const retry = await world.publish([SLOT], 1);
    expect(retry).toMatchObject({ schedule_version: 1, replayed: true });
    expect(world.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(
      world.world.committed.filter((r) => r.table === 'versions'),
    ).toHaveLength(1);
    expect(
      world.world.committed.find((r) => r.table === 'notifications'),
    ).toMatchObject({ recipient_staff_id: STAFF, dispatch_status: 'pending' });
  });

  it('BP-BLUEPRINT-0568-FRESH019-AC-001 Fresh rollback-and-outage check on the immutable publication (second proof)', async () => {
    const world = scheduleWorld(
      [
        canonicalSlot(SLOT),
        canonicalSlot(SLOT_2, {
          start_instant: localWallTimeToInstant(EXAM_DAY, '13:00:00', TZ),
          end_instant: localWallTimeToInstant(EXAM_DAY, '15:00:00', TZ),
          start_time: new Date('1970-01-01T13:00:00.000Z'),
          end_time: new Date('1970-01-01T15:00:00.000Z'),
        }),
      ],
      { invigilators: [STAFF] },
    );
    const first = await world.publish([SLOT_2, SLOT], 7);
    const before = world.world.committed.length;
    for (let i = 0; i < 3; i += 1) {
      await expect(world.publish([SLOT, SLOT_2], 7)).resolves.toEqual({
        id: 'version-1',
        schedule_version: first.schedule_version,
        slot_count: 2,
        replayed: true,
      });
    }
    expect(world.world.committed).toHaveLength(before);
    await expect(world.publish([SLOT], 7)).rejects.toThrow(
      'intent_id was already used for another schedule version',
    );
    const notification = world.world.committed.find(
      (r) => r.table === 'notifications',
    );
    const outcome = policy.publicationOutcome(
      { committed: true, version_id: first.id, replay: true },
      { status: 'outage' },
    );
    expect(notification?.dispatch_status).toBe('pending');
    expect(outcome).toMatchObject({
      publication: 'authoritative',
      delivery: 'pending',
      republish: false,
      notification_proves_publication: false,
    });
  });

  it('BP-BLUEPRINT-0569-AC-001 Exam card requires current approval; arrangements request is not approval; waiver registers without settlement', async () => {
    const registration: Row = {
      id: REG,
      status: 'pending',
      student_id: STUDENT,
    };
    const prisma: Row = {
      tenants: { findFirst: jest.fn().mockResolvedValue({ timezone: TZ }) },
      university_exam_registrations: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.status && where.status !== registration.status
              ? null
              : registration,
          ),
        ),
      },
      university_exam_arrangement_requests: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
      university_exam_slips: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    await new UniversityExamArrangementsService(db(prisma)).requestArrangement(
      context,
      REG,
      { reason: 'Needs a scribe', intent_id: intent(1) },
    );
    const slips = new UniversityExamSlipsService(db(prisma));
    await expect(
      slips.issueSlip(context, REG, { intent_id: intent(2) }),
    ).rejects.toThrow(
      'A slip needs an approved registration; it is not issued while under review',
    );
    expect(prisma.university_exam_slips.create).not.toHaveBeenCalled();

    registration.status = 'approved';
    const slip = (await slips.issueSlip(context, REG, {
      intent_id: intent(3),
    })) as Row;
    expect(slip).toMatchObject({
      registration_id: REG,
      recipient_student_id: STUDENT,
    });
    for (const key of Object.keys(slip)) {
      expect(key).not.toMatch(/pay|settle|fee|waiver|amount/);
    }
    expect(
      policy.slipIssuable(registration as never, {
        registration_id: REG,
        student_id: STUDENT,
      }),
    ).toMatchObject({
      allowed: true,
      settlement_effect: 'none',
      proves_payment: false,
    });

    // A denial landing between the read and the write leaves no slip.
    prisma.university_exam_registrations.findFirst.mockImplementation(
      ({ where }: { where: Row }) =>
        Promise.resolve(where.status ? null : { ...registration }),
    );
    await expect(
      slips.issueSlip(context, REG, { intent_id: intent(4) }),
    ).rejects.toThrow('Registration is no longer approved; no slip was issued');
  });

  it('BP-BLUEPRINT-0570-AC-001 Implicit debt bar or 75 percent threshold is denied; separately approved restrictions need notice and appeal', async () => {
    for (const rule of ['attendance_75_percent', 'debt_bar', 'good_standing']) {
      const errors = await validate(
        plainToInstance(RecordEligibilityPolicyDto, {
          expected_version: 0,
          rule_refs: [rule],
          notice_text: 'Notice',
          intent_id: intent(1),
        }),
      );
      expect(errors.map((e) => e.property)).toContain('rule_refs');
    }
    const restrictions: Row[] = [];
    let policyRow: Row | null = null;
    const prisma: Row = {
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue({ id: REG }),
      },
      university_exam_eligibility_policy_versions: {
        findFirst: jest.fn(() => Promise.resolve(policyRow)),
      },
      university_exam_restrictions: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            restrictions.find((r) =>
              where.intent_id
                ? r.intent_id === where.intent_id
                : r.id === where.id,
            ) ?? null,
          ),
        ),
        findMany: jest.fn(() =>
          Promise.resolve(
            restrictions.filter((r) =>
              ['in_effect', 'under_appeal'].includes(r.restriction_status),
            ),
          ),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = { id: 'restriction-1', ...data };
          restrictions.push(row);
          return Promise.resolve(row);
        }),
        updateMany: jest.fn(({ data }: { data: Row }) => {
          Object.assign(restrictions[0], data);
          return Promise.resolve({ count: 1 });
        }),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const service = new UniversityExamEligibilityService(db(prisma));
    const body = {
      scope: 'exam_sitting_only' as const,
      notice_text: 'Sitting restricted pending appeal window',
      approval_ref: 'board-7',
      intent_id: intent(2),
    };
    await expect(service.recordRestriction(context, REG, body)).rejects.toThrow(
      'POLICY_MISSING',
    );
    await expect(service.evaluate(context, REG)).rejects.toThrow(
      'POLICY_MISSING',
    );

    policyRow = { policy_version: 1, rule_refs: ['administrative_decision'] };
    const restriction = (await service.recordRestriction(
      context,
      REG,
      body,
    )) as Row;
    expect(restriction).toMatchObject({
      restriction_scope: 'exam_sitting_only',
      restriction_status: 'in_effect',
      notice_text: body.notice_text,
      policy_version: 1,
    });
    const appealed = (await service.appealRestriction(
      context,
      'restriction-1',
      {
        appeal_reason: 'Disputed',
        intent_id: intent(3),
      },
    )) as Row;
    expect(appealed.restriction_status).toBe('under_appeal');
    const outcome = await service.evaluate(context, REG);
    expect(outcome.eligibility).toBe('restricted');
    expect(outcome.referenced_decisions).toEqual(['administrative_decision']);
    expect(
      policy.restrictionAllowed({
        rule_refs: ['administrative_decision'],
        restriction: {
          scope: body.scope,
          notice_text: body.notice_text,
          approval_ref: body.approval_ref,
        },
      }).appeal_path,
    ).toBe('under_appeal');
  });

  it('BP-BLUEPRINT-0571-AC-001 Deterministic allocation proposal is not authority; plans publish only after human review', async () => {
    const inputs = {
      capacity: 30,
      candidateIds: [REG, REG_2].sort(),
      staffIds: [STAFF],
    };
    const plan: Row = {
      id: 'plan-1',
      timetable_id: SLOT,
      plan_version: 1,
      status: 'proposed',
      input_digest: seatPlanDigest(inputs, 1),
      invigilators_required: 1,
      publish_intent_id: null,
    };
    const prisma: Row = {
      university_exam_seat_plans: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(where.status === 'published' ? null : plan),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      university_exam_timetable: {
        findFirst: jest.fn().mockResolvedValue({
          id: SLOT,
          exam_period_id: PERIOD,
          exam_venue_id: VENUE,
          published_at: new Date('2026-11-01T00:00:00.000Z'),
        }),
      },
      university_exam_venues: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ capacity: 30, is_active: true }),
      },
      university_exam_registrations: {
        findMany: jest.fn().mockResolvedValue([{ id: REG }, { id: REG_2 }]),
      },
      university_exam_invigilators: {
        findMany: jest.fn().mockResolvedValue([{ staff_id: STAFF }]),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      university_exam_seat_reservations: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      university_exam_seat_plan_items: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      security_audit_log: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const service = new UniversityExamSeatPlansService(db(prisma));

    // Inputs changed since the proposal: refused, nothing seated.
    prisma.university_exam_registrations.findMany.mockResolvedValueOnce([
      { id: REG },
    ]);
    await expect(
      service.publishPlan(context, SLOT, 'plan-1', { intent_id: intent(1) }),
    ).rejects.toThrow('Plan inputs changed since proposal; propose a new plan');
    expect(
      prisma.university_exam_seat_reservations.createMany,
    ).not.toHaveBeenCalled();

    const published = await service.publishPlan(context, SLOT, 'plan-1', {
      intent_id: intent(2),
    });
    expect(published).toMatchObject({ status: 'published', seat_count: 2 });
    expect(
      prisma.university_exam_seat_reservations.createMany,
    ).toHaveBeenCalledTimes(1);
    // The proposal conferred no invigilator authority: no assignment was written.
    expect(prisma.university_exam_invigilators.create).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_invigilators.updateMany,
    ).not.toHaveBeenCalled();
    expect(prisma.security_audit_log.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ user_id: USER }),
      }),
    );

    plan.status = 'superseded';
    await expect(
      service.publishPlan(context, SLOT, 'plan-1', { intent_id: intent(3) }),
    ).rejects.toThrow(
      'Plan is superseded; only a proposed plan can be published',
    );
    expect(
      policy.planPublishable(
        {
          status: 'proposed',
          input_digest: plan.input_digest,
          current_digest: plan.input_digest,
          inputs,
          invigilators_required: 1,
        },
        { kind: 'planner', authorised: true },
      ).allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0572-AC-001 Paper custody is not proof of digital assessment; each mode needs its own evidence', async () => {
    const digitalSlot = canonicalSlot(SLOT, { exam_mode: 'digital' });
    const paperOnly = scheduleWorld([digitalSlot], { profiles: ['written'] });
    const refusal = await paperOnly.publish([SLOT], 1).catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(ErrorCode.POLICY_MISSING);
    expect(paperOnly.world.committed).toEqual([]);

    const prisma: Row = {
      university_exam_mode_custody_profiles: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
      security_audit_log: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const profile = (await new UniversityExamModeCustodyService(
      db(prisma),
    ).recordProfile(context, {
      exam_mode: 'digital',
      expected_version: 0,
      custody_ref: 'lms-vault',
      identity_ref: 'sso-proctor',
      accessible_participation_ref: 'screen-reader-profile',
      timing_ref: 'server-clock',
      submission_receipt_ref: 'hash-receipt',
      interruption_recovery_ref: 'autosave-resume',
      intent_id: intent(2),
    })) as Row;
    expect(profile).toMatchObject({ exam_mode: 'digital', profile_version: 1 });
    expect(
      policy.modeCustodyComplete('digital', [profile as never]).allowed,
    ).toBe(true);

    const withDigital = scheduleWorld([digitalSlot], {
      profiles: ['written', 'digital'],
    });
    await expect(withDigital.publish([SLOT], 3)).resolves.toMatchObject({
      slot_count: 1,
    });
  });

  it('BP-BLUEPRINT-0573-AC-001 Unmoderated mark does not publish and no retake is scheduled automatically', async () => {
    let grading: Row | null = {
      policy_version: 1,
      moderation_required: true,
      board_approval_required: false,
      separation_required: true,
    };
    const approvals: Row[] = [];
    const prisma: Row = {
      university_exam_result_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Row }) => Promise.resolve(data)),
      },
      university_exam_mark_entries: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'mark-1', registration_id: REG }),
      },
      university_exam_grading_policies: {
        findFirst: jest.fn(() => Promise.resolve(grading)),
      },
      university_exam_result_approvals: {
        findMany: jest.fn(() => Promise.resolve(approvals)),
      },
      security_audit_log: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    const service = new UniversityExamResultsPublishService(db(prisma));

    const unmoderated = await service
      .publish(context, 'mark-1', intent(1))
      .catch((e) => e);
    expect(unmoderated).toBeInstanceOf(DomainException);
    expect((unmoderated as DomainException).code).toBe(
      ErrorCode.STATE_CONFLICT,
    );
    expect((unmoderated as Error).message).toContain('NOT_MODERATED');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    // No retake/supplementary decision table exists on this double: nothing is scheduled.
    expect(prisma.university_exam_result_decisions).toBeUndefined();

    grading = null;
    const missing = await service
      .publish(context, 'mark-1', intent(2))
      .catch((e) => e);
    expect((missing as DomainException).code).toBe(ErrorCode.POLICY_MISSING);

    grading = {
      policy_version: 1,
      moderation_required: true,
      board_approval_required: false,
      separation_required: true,
    };
    approvals.push({ approval_kind: 'moderation' });
    const version = (await service.publish(
      context,
      'mark-1',
      intent(3),
    )) as Row;
    expect(version).toMatchObject({
      result_version: 1,
      supersedes_id: null,
      mark_id: 'mark-1',
    });
    expect(
      policy.resultPublishable({
        policy: grading as never,
        hasModeration: false,
        hasBoard: false,
        isLatestMark: true,
      }).schedules_retake,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0574-AC-001 Integrity suspicion is not a finding and incident evidence stays out of ordinary results', async () => {
    const stored = {
      id: 'inc-1',
      tenant_id: TENANT,
      timetable_id: SLOT,
      registration_id: REG,
      incident_kind: 'suspicion',
      incident_status: 'suspected',
      reason: 'Phone visible',
      recorded_by: USER,
      intent_id: intent(1),
      created_at: new Date('2026-11-20T08:00:00.000Z'),
    };
    const tx = {
      university_exam_integrity_incidents: {
        create: jest.fn(({ data }: { data: Row }) =>
          Promise.resolve({ ...stored, ...data }),
        ),
      },
      university_exam_integrity_evidence: { create: jest.fn() },
    };
    const prisma = {
      university_exam_timetable: {
        findFirst: jest.fn().mockResolvedValue({ id: SLOT }),
      },
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue({ id: REG }),
      },
      university_exam_integrity_incidents: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([stored]),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const service = new UniversityExamIntegrityService(db(prisma));
    const recorded = (await service.recordIncident(context, {
      timetable_id: SLOT,
      registration_id: REG,
      incident_kind: 'suspicion',
      reason: 'Phone visible',
      evidence_ref: 'cctv-clip-9',
      intent_id: intent(1),
    })) as Row;
    expect(recorded.incident_status).toBe('suspected');
    expect(tx.university_exam_integrity_incidents.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ incident_status: 'suspected' }),
    });
    expect(tx.university_exam_integrity_evidence.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        incident_id: 'inc-1',
        evidence_ref: 'cctv-clip-9',
      }),
    });
    const listed = await service.listIncidents(context, SLOT);
    for (const view of [recorded, ...listed]) {
      expect(Object.keys(view).sort()).toEqual(
        policy
          .integrityVisibility({ kind: 'integrity_officer' })
          .incident_fields.sort(),
      );
      expect(JSON.stringify(view)).not.toContain('cctv-clip-9');
    }
    expect(
      policy.integrityVisibility({ kind: 'ordinary_result_viewer' })
        .incident_fields,
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0575-AC-001 Invigilator receives only operational accommodation fields', async () => {
    const prisma = {
      university_exam_timetable: {
        findFirst: jest.fn().mockResolvedValue({ id: SLOT }),
      },
      university_exam_seat_reservations: {
        findMany: jest.fn().mockResolvedValue([
          { registration_id: REG, seat_number: 1 },
          { registration_id: REG_2, seat_number: 2 },
        ]),
      },
      university_exam_accommodation_decisions: {
        findMany: jest.fn().mockResolvedValue([
          {
            registration_id: REG,
            decision_status: 'approved',
            operational_adjustments: ['extra_time', 'clinical_basis_dyslexia'],
            decision_version: 3,
            reason: 'Clinical letter',
          },
          {
            registration_id: REG_2,
            decision_status: 'withdrawn',
            operational_adjustments: ['scribe'],
            decision_version: 2,
            reason: 'Expired',
          },
        ]),
      },
    };
    const projected = await new UniversityExamAccommodationService(
      db(prisma),
    ).projectForTimetable(context, SLOT);
    expect(projected).toEqual([
      {
        registration_id: REG,
        seat_number: 1,
        status: 'approved',
        operational_adjustments: ['extra_time'],
        decision_version: 3,
      },
      {
        registration_id: REG_2,
        seat_number: 2,
        status: 'withdrawn',
        operational_adjustments: [],
        decision_version: 2,
      },
    ]);
    expect(JSON.stringify(projected)).not.toMatch(/Clinical|clinical|reason/);
    expect(
      policy.accommodationProjection(
        {
          seat: { registration_id: REG, seat_number: 1 },
          latest: {
            decision_status: 'approved',
            operational_adjustments: ['extra_time'],
            decision_version: 3,
          },
        },
        { kind: 'exam_office', capability: true },
      ),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0576-AC-001 Small-cohort grade distributions are suppressed consistently across report and export', async () => {
    let reportPolicy: Row | null = { policy_version: 2, min_cohort_size: 5 };
    const stamp = new Date('2026-11-25T00:00:00.000Z');
    const tx = {
      university_exam_report_policies: {
        findFirst: jest.fn(() => Promise.resolve(reportPolicy)),
      },
      university_exam_mark_entries: {
        groupBy: jest.fn().mockResolvedValue([
          { mark_version: 1, _count: { _all: 3 } },
          { mark_version: 2, _count: { _all: 7 } },
        ]),
        count: jest.fn().mockResolvedValue(10),
        aggregate: jest.fn().mockResolvedValue({ _max: { created_at: stamp } }),
      },
      university_exam_result_versions: {
        groupBy: jest
          .fn()
          .mockResolvedValue([{ result_version: 1, _count: { _all: 4 } }]),
        count: jest.fn().mockResolvedValue(4),
        aggregate: jest.fn().mockResolvedValue({ _max: { created_at: null } }),
      },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const service = new UniversityExamReportsSittingsService(db(prisma));
    const report = (await service.gradingVersionReport(context)) as Row;
    expect(report).toMatchObject({
      report_kind: 'grading-version',
      denominator: 14,
      completeness: 'complete',
      source_version: { suppression_policy_version: 2 },
      suppression: { min_cohort_size: 5 },
    });
    const raw = [3, 7, 4];
    report.rows.forEach((row: Row, i: number) => {
      const expected = policy.distributionSuppressed(
        { count: raw[i] },
        { min_cohort_size: 5 },
      );
      expect(row.count).toEqual({
        value: expected.value,
        suppressed: expected.suppressed,
      });
    });
    // A second read (the export path reuses the same builder) is identical.
    expect(await service.gradingVersionReport(context)).toEqual(report);

    reportPolicy = null;
    await expect(service.gradingVersionReport(context)).rejects.toThrow(
      'POLICY_MISSING',
    );
  });

  it('BP-BLUEPRINT-0577-AC-001 Uncached first load offline and replay after revocation show explicit connected or denied paths', async () => {
    const NOW = new Date('2026-11-20T06:00:00.000Z');
    const policies: Row[] = [];
    const prisma = {
      university_exam_view_cache_policies: {
        findMany: jest.fn(() => Promise.resolve(policies)),
      },
    };
    const service = new UniversityExamViewsService(db(prisma));
    const empty = await service.manifest(context, NOW);
    expect(empty.views.every((v) => v.mode === 'connected_only')).toBe(true);
    expect(empty.uncached_first_load_offline).toBe('connected_path');
    expect(empty.purge_on).toEqual(
      expect.arrayContaining([
        'logout',
        'principal_switch',
        'revocation',
        'device_loss',
      ]),
    );
    expect(empty.principal_id).toBe(USER);

    policies.push({
      view_key: 'exam_timetable',
      policy_version: 1,
      cache_enabled: true,
      max_stale_seconds: 300,
      max_exposure_seconds: 3600,
    });
    const manifest = await service.manifest(context, NOW);
    const timetable = manifest.views.find(
      (v) => v.view_key === 'exam_timetable',
    );
    expect(timetable).toMatchObject({ mode: 'cached', policy_version: 1 });
    const cached = {
      view_key: 'exam_timetable',
      cached: true,
      principal_id: manifest.principal_id,
      tenant_id: manifest.tenant_id,
      expires_at: new Date(timetable?.expires_at as string),
    };
    const session = {
      principal_id: USER,
      tenant_id: TENANT,
      now: NOW,
      online: false,
    };
    expect(policy.cachedViewAllowed(cached, session).outcome).toBe(
      'serve_cached',
    );
    expect(
      policy.cachedViewAllowed(cached, { ...session, ended_by: 'revocation' })
        .outcome,
    ).toBe('denied_purge');
    expect(
      policy.cachedViewAllowed(
        { ...cached, view_key: 'exam_periods', cached: false },
        session,
      ).outcome,
    ).toBe('connected_path');
    expect(
      policy.cachedViewAllowed(cached, {
        ...session,
        now: new Date(NOW.getTime() + 3_600_000),
      }).allowed,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0578-AC-001 Concurrent adverse changes have exact expected refusals and recoveries', async () => {
    const review = tertiaryExamActivationReview();
    expect(review.activation_allowed).toBe(false);
    expect(review.blocked.sort()).toEqual(
      [
        'applicant_identity_duplicate_or_swap',
        'qualification_equivalency_stale',
        'offer_expired_or_corrected',
        'enrolment_idempotency_cross_school_replay',
        'award_rule_source_result_correction',
      ].sort(),
    );
    expect(review.missing).toEqual([]);
    // Sources are repository-relative ('backend/...'); resolve them from this
    // package root so the canonical backend-only mount checks the same files.
    const backendRoot = resolve(__dirname, '../..');
    for (const entry of TERTIARY_EXAM_ADVERSE_SUITE.filter(
      (e) => e.status === 'covered',
    )) {
      expect(
        existsSync(
          resolve(backendRoot, relative('backend', entry.source as string)),
        ),
      ).toBe(true);
    }

    // Seat race: the loser is refused and the winner's seat stands.
    const seats = seatWorld();
    await seats.service.reserveSeat(context, SLOT, {
      registration_id: REG,
      seat_number: 9,
      intent_id: intent(1),
    });
    await expect(
      seats.service.reserveSeat(context, SLOT, {
        registration_id: REG_2,
        seat_number: 9,
        intent_id: intent(2),
      }),
    ).rejects.toThrow(ConflictException);
    expect(seats.seats).toEqual([
      expect.objectContaining({ registration_id: REG }),
    ]);

    // Result supersession: a decision on the superseded version is refused.
    const prisma: Row = {
      university_exam_result_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      university_exam_result_versions: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.supersedes_id
              ? { id: 'version-2' }
              : { id: 'version-1', registration_id: REG },
          ),
        ),
      },
    };
    prisma.$transaction = jest.fn();
    const refusal = await new UniversityExamResultDecisionsService(db(prisma))
      .recordDecision(context, 'version-1', {
        decision_kind: 'deferred',
        reason: 'Illness',
        notice_ref: 'notice-1',
        intent_id: intent(3),
      })
      .catch((e: unknown) => e);
    expect((refusal as DomainException).code).toBe(ErrorCode.STATE_CONFLICT);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
