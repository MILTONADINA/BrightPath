import { HttpException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingReferralsService } from './counseling-referrals.service';
import { CreateReferralDto } from './dto/referral.dto';

/**
 * FR-004 (BP-COUNSEL-REFERRAL-001, AC BP-COUNSEL-REFERRAL-AC-001): one
 * minimum-data referral per referral intent (duplicate submission yields one
 * referral), created only by a caller with the referral capability and a
 * class-teacher relationship to the learner in the learner's own school.
 */
const TENANT = '10000000-0000-4000-8000-000000004001';
const SCHOOL = '20000000-0000-4000-8000-000000004001';
const OTHER_SCHOOL = '20000000-0000-4000-8000-000000004002';
const TEACHER = '30000000-0000-4000-8000-000000004001';
const STAFF = '40000000-0000-4000-8000-000000004001';
const LEARNER = '50000000-0000-4000-8000-000000004001';
const INTENT = '70000000-0000-4000-8000-000000004001';
const OTHER_INTENT = '70000000-0000-4000-8000-000000004002';

const teacher: CounselingActor = { tenantId: TENANT, actorId: TEACHER };

const referral = (over: Partial<CreateReferralDto> = {}): CreateReferralDto =>
  ({
    learner_id: LEARNER,
    category_code: 'wellbeing',
    reason_short: 'Seems withdrawn this week',
    intent_id: INTENT,
    ...over,
  }) as CreateReferralDto;

interface Options {
  /** School of the learner; null when the learner is absent from the tenant. */
  learnerSchool?: string | null;
  /** Schools where the caller holds counseling.referral.create. */
  grantedIn?: string[];
  isStaff?: boolean;
  isClassTeacher?: boolean;
}

function harness(options: Options = {}) {
  const learnerSchool =
    options.learnerSchool === undefined ? SCHOOL : options.learnerSchool;
  const grantedIn = options.grantedIn ?? [SCHOOL];
  const rows: Record<string, unknown>[] = [];
  const tx = {
    students: {
      findFirst: jest.fn(() =>
        Promise.resolve(
          learnerSchool ? { organization_id: learnerSchool } : null,
        ),
      ),
    },
    staff: {
      findFirst: jest.fn(() =>
        Promise.resolve(options.isStaff === false ? null : { id: STAFF }),
      ),
    },
    student_enrollments: {
      findFirst: jest.fn(() =>
        Promise.resolve(
          options.isClassTeacher === false ? null : { id: 'enrolment-1' },
        ),
      ),
    },
    counseling_referrals: {
      findFirst: jest.fn(({ where }: { where: { intent_id: string } }) =>
        Promise.resolve(
          rows.find((row) => row.intent_id === where.intent_id) ?? null,
        ),
      ),
      findMany: jest.fn(() => Promise.resolve([...rows])),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `referral-${rows.length + 1}`,
          status: 'submitted',
          status_at: new Date('2026-11-12T08:00:00.000Z'),
          created_at: new Date('2026-11-12T08:00:00.000Z'),
          ...data,
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn((_t: string, school: string, _a: string, id: string) =>
      Promise.resolve(
        id === 'counseling.referral.create' && grantedIn.includes(school),
      ),
    ),
  };
  const service = new CounselingReferralsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as CounselingCapabilityService,
  );
  return { service, tx, rows, audit, capability };
}

async function refusal(run: Promise<unknown>): Promise<HttpException> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    return error as HttpException;
  }
  throw new Error('expected a refusal');
}

async function expectHiddenTarget(run: Promise<unknown>): Promise<unknown> {
  const error = await refusal(run);
  expect(error.getStatus()).toBe(404);
  const body = error.getResponse();
  expect(body).toMatchObject({ code: ErrorCode.COUNSELING_REFERRAL_NOT_FOUND });
  expect(JSON.stringify(body)).not.toContain(LEARNER);
  return body;
}

describe('FR-004 BP-COUNSEL-REFERRAL-001: one minimum referral per intent, from a related referrer only', () => {
  it('a replayed intent yields one referral and the same status projection', async () => {
    const h = harness();
    const first = await h.service.createReferral(teacher, referral());
    const second = await h.service.createReferral(teacher, referral());
    expect(second).toEqual(first);
    expect(h.tx.counseling_referrals.create).toHaveBeenCalledTimes(1);
    expect(h.rows).toHaveLength(1);
    expect(Object.keys(first).sort()).toEqual(['id', 'status', 'status_at']);
  });

  it('the intent lookup is scoped by tenant, school and referrer', async () => {
    const h = harness();
    await h.service.createReferral(teacher, referral());
    expect(h.tx.counseling_referrals.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        referrer_principal_id: TEACHER,
        intent_id: INTENT,
      },
    });
    expect(h.rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      referrer_principal_id: TEACHER,
      learner_id: LEARNER,
    });
  });

  it.each([
    ['reason', { reason_short: 'A different reason' }],
    ['category', { category_code: 'family_concern' }],
    ['learner', { learner_id: '50000000-0000-4000-8000-000000004009' }],
  ])(
    'the same intent with a different %s is 409 COUNSELING.INTENT.CONFLICT',
    async (_label, over) => {
      const h = harness();
      await h.service.createReferral(teacher, referral());
      const error = await refusal(
        h.service.createReferral(teacher, referral(over)),
      );
      expect(error.getStatus()).toBe(409);
      expect(error.getResponse()).toMatchObject({
        code: ErrorCode.COUNSELING_INTENT_CONFLICT,
      });
      expect(h.rows).toHaveLength(1);
    },
  );

  it('a different intent with the same content creates a second referral', async () => {
    const h = harness();
    await h.service.createReferral(teacher, referral());
    await h.service.createReferral(
      teacher,
      referral({ intent_id: OTHER_INTENT }),
    );
    expect(h.rows).toHaveLength(2);
  });

  it('a learner absent from the tenant is the non-revealing 404', async () => {
    const h = harness({ learnerSchool: null });
    await expectHiddenTarget(h.service.createReferral(teacher, referral()));
    expect(h.tx.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, id: LEARNER, deleted_at: null },
      }),
    );
    expect(h.capability.has).not.toHaveBeenCalled();
    expect(h.tx.counseling_referrals.create).not.toHaveBeenCalled();
  });

  it('a learner in a school where the caller holds no referral capability is the same 404', async () => {
    const h = harness({ learnerSchool: OTHER_SCHOOL, grantedIn: [SCHOOL] });
    await expectHiddenTarget(h.service.createReferral(teacher, referral()));
    expect(h.capability.has).toHaveBeenCalledWith(
      TENANT,
      OTHER_SCHOOL,
      TEACHER,
      'counseling.referral.create',
    );
    expect(h.tx.staff.findFirst).not.toHaveBeenCalled();
    expect(h.tx.counseling_referrals.create).not.toHaveBeenCalled();
  });

  it('a caller who is not staff in the learner school is refused', async () => {
    const h = harness({ isStaff: false });
    await expectHiddenTarget(h.service.createReferral(teacher, referral()));
    expect(h.tx.staff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          user_id: TEACHER,
        },
      }),
    );
    expect(h.tx.counseling_referrals.create).not.toHaveBeenCalled();
  });

  it('a caller without a class-teacher relationship to the learner is refused', async () => {
    const h = harness({ isClassTeacher: false });
    await expectHiddenTarget(h.service.createReferral(teacher, referral()));
    expect(h.tx.student_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          student_id: LEARNER,
          deleted_at: null,
          class_sections: { class_teacher_id: STAFF },
        }),
      }),
    );
    expect(h.tx.counseling_referrals.create).not.toHaveBeenCalled();
  });

  it('every refusal cause returns one identical body and audits scope only', async () => {
    const bodies = [];
    for (const options of [
      { learnerSchool: null },
      { grantedIn: [] },
      { isStaff: false },
      { isClassTeacher: false },
    ] as Options[]) {
      const h = harness(options);
      bodies.push(
        await expectHiddenTarget(h.service.createReferral(teacher, referral())),
      );
      expect(h.audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          changes: expect.objectContaining({
            scope: 'referral_denied',
            operation: 'counseling.referral.create',
          }),
        }),
      );
      expect(JSON.stringify(h.audit.log.mock.calls)).not.toContain(
        'withdrawn',
      );
    }
    for (const body of bodies) expect(body).toEqual(bodies[0]);
  });
});
