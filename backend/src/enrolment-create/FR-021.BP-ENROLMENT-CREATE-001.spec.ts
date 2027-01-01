// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { openPeriodReads } from './enrolment-period.spec-helper';
import { UserRole } from '../auth/roles.decorator';
import { EnrolmentCreateService } from './enrolment-create.service';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import { enrolmentRequestDigest } from './enrolment-create-helper';
const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const COHORT = '66666666-6666-4666-8666-666666666666';
const CALENDAR = '77777777-7777-4777-8777-777777777777';
const PREREQ = '88888888-8888-4888-8888-888888888888';
const INTENT = '99999999-9999-4999-8999-999999999999';
const POLICY = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const MEMBERSHIP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function dto(
  overrides: Partial<CreateEnrolmentMembershipDto> = {},
): CreateEnrolmentMembershipDto {
  return {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    cohort_version_id: COHORT,
    effective_from: '2026-01-19',
    prerequisite_record_id: PREREQ,
    intent_id: INTENT,
    ...overrides,
  };
}

function membershipRow(request: CreateEnrolmentMembershipDto, digest?: string) {
  return {
    id: MEMBERSHIP,
    tenant_id: TENANT,
    organization_id: request.organization_id,
    learner_id: request.learner_id,
    cohort_version_id: request.cohort_version_id,
    calendar_version_id: CALENDAR,
    effective_from: new Date('2026-01-19T00:00:00.000Z'),
    status: 'active',
    prerequisite_record_id: request.prerequisite_record_id,
    intent_id: request.intent_id,
    request_digest: digest ?? enrolmentRequestDigest(request),
    created_by: ACTOR,
    created_at: new Date('2026-11-10T12:00:00.000Z'),
  };
}

/**
 * Transaction surface. It exposes ONLY the enrolment-create tables, so any
 * guardian, invoice, placement or consent write would throw a TypeError.
 */
function makeTx() {
  return {
    ...openPeriodReads(),
    $executeRaw: jest.fn().mockResolvedValue(0),
    enrolment_membership_ends: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    student_enrollments: { count: jest.fn().mockResolvedValue(0) },
    enrolment_memberships: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(async ({ data }: { data: MembershipCreateData }) =>
        membershipRow(
          {
            organization_id: data.organization_id,
            learner_id: data.learner_id,
            cohort_version_id: data.cohort_version_id,
            effective_from: '2026-01-19',
            prerequisite_record_id: data.prerequisite_record_id,
            intent_id: data.intent_id,
          } as CreateEnrolmentMembershipDto,
          data.request_digest,
        ),
      ),
    },
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: POLICY,
        configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
      }),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, current_status: 'active' }),
    },
    academic_cohort_versions: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'published',
        calendar_version_id: CALENDAR,
      }),
    },
    enrolment_prerequisite_records: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ prerequisite_kind: 'ACCEPTED_OFFER' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

type Tx = ReturnType<typeof makeTx>;

type MembershipCreateData = {
  organization_id: string;
  learner_id: string;
  cohort_version_id: string;
  prerequisite_record_id: string;
  intent_id: string;
  request_digest: string;
};

function makeService(
  options: {
    schools?: string[];
    tx?: Tx;
  } = {},
) {
  const tx = options.tx ?? makeTx();
  schoolCapabilityGrants.mockResolvedValue(
    (options.schools ?? [SCHOOL]).map((organizationId) => ({ organizationId })),
  );
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: UserRole.ADMIN, organization_id: null }]),
    },
    $transaction: jest.fn((fn: (client: Tx) => Promise<unknown>) => fn(tx)),
    // A refused create re-reads its intent outside the transaction (FR-023).
    enrolment_memberships: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const service = new EnrolmentCreateService(prisma as never);
  return { service, prisma, tx };
}
describe('BP-ENROLMENT-CREATE-001 FR-021 enrolment creates one exact learner-school-period-cohort membership or a typed refusal with no orphan', () => {
  it('BP-ENROLMENT-CREATE-001 FR-021: a first enrolment creates exactly one membership bound to learner, school, calendar period and cohort and consumes its prerequisite', async () => {
    const { service, tx } = makeService();
    const result = await service.create(TENANT, ACTOR, dto());
    expect(tx.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(tx.enrolment_memberships.create.mock.calls[0][0].data).toMatchObject(
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        learner_id: LEARNER,
        cohort_version_id: COHORT,
        calendar_version_id: CALENDAR,
        prerequisite_record_id: PREREQ,
        status: 'active',
      },
    );
    expect(tx.enrolment_prerequisite_records.updateMany).toHaveBeenCalledTimes(
      1,
    );
    expect(result).toMatchObject({
      id: MEMBERSHIP,
      calendar_version_id: CALENDAR,
    });
  });

  it('BP-ENROLMENT-CREATE-001 FR-021: a replayed enrolment returns the same membership and a concurrent loser gets ENROLMENT_CONFLICT with no consumption', async () => {
    const request = dto();
    const replayTx = makeTx();
    replayTx.enrolment_memberships.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) =>
        where.intent_id === INTENT ? membershipRow(request) : null,
    );
    const replay = await makeService({ tx: replayTx }).service.create(
      TENANT,
      ACTOR,
      request,
    );
    expect(replay.id).toBe(MEMBERSHIP);
    expect(replayTx.enrolment_memberships.create).not.toHaveBeenCalled();

    const raceTx = makeTx();
    raceTx.enrolment_memberships.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      makeService({ tx: raceTx }).service.create(TENANT, ACTOR, dto()),
    ).rejects.toMatchObject({ response: { code: 'ENROLMENT_CONFLICT' } });
    expect(
      raceTx.enrolment_prerequisite_records.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('BP-ENROLMENT-CREATE-001 FR-021: a period or cohort change (superseded cohort), a cross-school learner or an unauthorized prerequisite refuses and leaves no orphan membership', async () => {
    const stale = makeTx();
    stale.academic_cohort_versions.findFirst.mockResolvedValue({
      status: 'superseded',
      calendar_version_id: CALENDAR,
    });
    await expect(
      makeService({ tx: stale }).service.create(TENANT, ACTOR, dto()),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_COHORT_NOT_CURRENT' },
    });

    const crossSchool = makeTx();
    crossSchool.students.findFirst.mockResolvedValue(null);
    await expect(
      makeService({ tx: crossSchool }).service.create(TENANT, ACTOR, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);

    const noPrereq = makeTx();
    noPrereq.enrolment_prerequisite_records.findFirst.mockResolvedValue(null);
    await expect(
      makeService({ tx: noPrereq }).service.create(TENANT, ACTOR, dto()),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED' },
    });
    for (const t of [stale, crossSchool, noPrereq]) {
      expect(t.enrolment_memberships.create).not.toHaveBeenCalled();
      expect(
        t.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
    }
    expect(stale.academic_cohort_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
  });

  it('BP-ENROLMENT-CREATE-001 FR-021: an actor authorized only for another school cannot create the membership', async () => {
    const { service, tx } = makeService({
      schools: [OTHER_SCHOOL],
    });
    await expect(service.create(TENANT, ACTOR, dto())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
  });
});
