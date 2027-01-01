// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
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

// Row BP-ENROLMENT-CREATE-001 (FR-021, FR-022, FR-023; US-31.4).
// Each test fails if the predicate, refusal or idempotency rule it names is removed.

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

describe('BP-ENROLMENT-CREATE-001 enrolment create boundary', () => {
  describe('predicates: tenant and school scope on every row read and write', () => {
    it('scopes the learner, cohort, policy, prerequisite and duplicate reads to tenant and school', async () => {
      const { service, tx } = makeService();

      await service.create(TENANT, ACTOR, dto());

      expect(
        tx.enrolment_prerequisite_policy_versions.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
          }),
        }),
      );
      expect(tx.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: LEARNER,
            tenant_id: TENANT,
            organization_id: SCHOOL,
          }),
        }),
      );
      expect(tx.academic_cohort_versions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: COHORT,
            tenant_id: TENANT,
            organization_id: SCHOOL,
          }),
        }),
      );
      expect(tx.enrolment_prerequisite_records.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: PREREQ,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            learner_id: LEARNER,
          }),
        }),
      );
      expect(tx.enrolment_memberships.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            learner_id: LEARNER,
            cohort_version_id: COHORT,
            status: 'active',
          }),
        }),
      );
    });

    it('refuses a learner who is not a live student of the requested school (no membership written)', async () => {
      const tx = makeTx();
      tx.students.findFirst.mockResolvedValue(null);
      const { service } = makeService({ tx });

      await expect(service.create(TENANT, ACTOR, dto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('OWNER-GRANT-001 BP-ENROLMENT-CREATE-001 refuses a sibling-school grant before any transaction', async () => {
      const { service, prisma } = makeService({
        schools: [OTHER_SCHOOL],
      });

      await expect(service.create(TENANT, ACTOR, dto())).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('refusal: enrolment-prerequisite policy is unconfigured (LB-07-ACADEMIC)', () => {
    it.each([
      ['no published policy exists', null],
      ['the published configuration is empty', { configuration: {} }],
      [
        'the kinds list is empty',
        { configuration: { prerequisite_kinds: [] } },
      ],
      [
        'a kind is not a string',
        { configuration: { prerequisite_kinds: [7] } },
      ],
    ])(
      'refuses with 409 ENROLMENT_PREREQUISITE_NOT_CONFIGURED when %s',
      async (_label, policy) => {
        const tx = makeTx();
        tx.enrolment_prerequisite_policy_versions.findFirst.mockResolvedValue(
          policy as never,
        );
        const { service } = makeService({ tx });

        const error = await service
          .create(TENANT, ACTOR, dto())
          .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(ConflictException);
        expect((error as ConflictException).getResponse()).toMatchObject({
          code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
        });
        expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
        expect(
          tx.enrolment_prerequisite_records.updateMany,
        ).not.toHaveBeenCalled();
      },
    );
  });

  describe('refusal: prerequisite, cohort and duplicate rules', () => {
    it('refuses an unconsumed-but-unknown or already-consumed prerequisite with ENROLMENT_PREREQUISITE_NOT_AUTHORIZED', async () => {
      const tx = makeTx();
      tx.enrolment_prerequisite_records.findFirst.mockResolvedValue(null);
      const { service } = makeService({ tx });

      await expect(service.create(TENANT, ACTOR, dto())).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED' },
      });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    });

    it('refuses a prerequisite whose kind the school has not configured', async () => {
      const tx = makeTx();
      tx.enrolment_prerequisite_records.findFirst.mockResolvedValue({
        prerequisite_kind: 'OTHER_KIND',
      });
      const { service } = makeService({ tx });

      await expect(service.create(TENANT, ACTOR, dto())).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED' },
      });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    });

    it('refuses a superseded cohort version with ENROLMENT_COHORT_NOT_CURRENT', async () => {
      const tx = makeTx();
      tx.academic_cohort_versions.findFirst.mockResolvedValue({
        status: 'superseded',
        calendar_version_id: CALENDAR,
      });
      const { service } = makeService({ tx });

      await expect(service.create(TENANT, ACTOR, dto())).rejects.toMatchObject({
        response: { code: 'ENROLMENT_COHORT_NOT_CURRENT' },
      });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    });

    it('refuses a second active enrolment for the same learner and cohort version with 409', async () => {
      const tx = makeTx();
      tx.enrolment_memberships.findFirst.mockImplementation(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.status === 'active' ? { id: 'existing' } : null,
      );
      const { service } = makeService({ tx });

      await expect(service.create(TENANT, ACTOR, dto())).rejects.toMatchObject({
        response: { code: 'ENROLMENT_DUPLICATE_ACTIVE' },
      });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('maps a lost race on the database unique constraints to ENROLMENT_CONFLICT with no second membership', async () => {
      const tx = makeTx();
      tx.enrolment_memberships.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      const { service } = makeService({ tx });

      await expect(service.create(TENANT, ACTOR, dto())).rejects.toMatchObject({
        response: { code: 'ENROLMENT_CONFLICT' },
      });
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('idempotency: intent_id yields one effect', () => {
    it('creates one membership and consumes the prerequisite inside the same transaction', async () => {
      const { service, prisma, tx } = makeService();

      const result = await service.create(TENANT, ACTOR, dto());

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.enrolment_memberships.create).toHaveBeenCalledTimes(1);
      expect(tx.enrolment_prerequisite_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: PREREQ, consumed_at: null }),
          data: expect.objectContaining({
            consumed_by_membership_id: MEMBERSHIP,
          }),
        }),
      );
      expect(result).toMatchObject({
        id: MEMBERSHIP,
        intent_id: INTENT,
        effective_from: '2026-01-19',
        calendar_version_id: CALENDAR,
      });
    });

    it('replays the same intent with the same content and returns the existing membership with no second effect', async () => {
      const request = dto();
      const tx = makeTx();
      tx.enrolment_memberships.findFirst.mockImplementation(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.intent_id === INTENT ? membershipRow(request) : null,
      );
      const { service } = makeService({ tx });

      const result = await service.create(TENANT, ACTOR, request);

      expect(result).toMatchObject({ id: MEMBERSHIP, intent_id: INTENT });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
      expect(
        tx.enrolment_prerequisite_records.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        tx.enrolment_prerequisite_policy_versions.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('refuses an intent reused for different content with 409 ENROLMENT_INTENT_REUSED', async () => {
      const original = dto();
      const tx = makeTx();
      tx.enrolment_memberships.findFirst.mockResolvedValue(
        membershipRow(original),
      );
      const { service } = makeService({ tx });

      await expect(
        service.create(
          TENANT,
          ACTOR,
          dto({ learner_id: '12121212-1212-4121-8121-121212121212' }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_INTENT_REUSED' },
      });
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    });
  });

  describe('no side effects beyond the membership', () => {
    it('writes only the membership and the prerequisite consumption (the transaction exposes no other table)', async () => {
      const { service, tx } = makeService();

      await service.create(TENANT, ACTOR, dto());

      const created = tx.enrolment_memberships.create.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(Object.keys(created.data).sort()).toEqual(
        [
          'calendar_version_id',
          'cohort_version_id',
          'created_by',
          'effective_from',
          'intent_id',
          'learner_id',
          'organization_id',
          'prerequisite_record_id',
          'request_digest',
          'status',
          'tenant_id',
        ].sort(),
      );
    });
  });
});
