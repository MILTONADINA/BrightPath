import { ConflictException, ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UserRole } from '../auth/roles.decorator';
import { CreateEnrolmentPrerequisiteDto } from './dto/create-enrolment-prerequisite.dto';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

// Row BP-ENROLMENT-CREATE-001 (FR-021, FR-022; US-31.4). Each test fails if the
// published-policy gate, kind check, scope predicate, intent replay or side-effect
// boundary it names is removed.

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const INTENT = '99999999-9999-4999-8999-999999999999';
const RECORD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function dto(
  overrides: Partial<CreateEnrolmentPrerequisiteDto> = {},
): CreateEnrolmentPrerequisiteDto {
  return {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    prerequisite_kind: 'ACCEPTED_OFFER',
    intent_id: INTENT,
    ...overrides,
  };
}

function recordRow(
  request: Pick<
    CreateEnrolmentPrerequisiteDto,
    'organization_id' | 'learner_id' | 'prerequisite_kind' | 'intent_id'
  >,
  digest?: string,
) {
  return {
    id: RECORD,
    tenant_id: TENANT,
    organization_id: request.organization_id,
    learner_id: request.learner_id,
    prerequisite_kind: request.prerequisite_kind,
    authorized_by: ACTOR,
    authorized_at: new Date('2026-11-10T08:00:00.000Z'),
    consumed_at: null,
    consumed_by_membership_id: null,
    intent_id: request.intent_id,
    request_digest: digest ?? null,
  };
}

/**
 * Transaction surface. It exposes ONLY the policy, learner and prerequisite
 * tables, so a guardian, invoice, placement or consent write would throw a TypeError.
 */
function makeTx(options: { kinds?: string[] | null } = {}) {
  const kinds =
    options.kinds === undefined ? ['ACCEPTED_OFFER'] : options.kinds;
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    enrolment_prerequisite_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          kinds === null
            ? null
            : { id: 'policy-1', configuration: { prerequisite_kinds: kinds } },
        ),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: LEARNER }) },
    enrolment_prerequisite_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: Record<string, string> }) =>
        recordRow(
          {
            organization_id: data.organization_id,
            learner_id: data.learner_id,
            prerequisite_kind: data.prerequisite_kind,
            intent_id: data.intent_id,
          },
          data.request_digest,
        ),
      ),
    },
  };
}

type Tx = ReturnType<typeof makeTx>;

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
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new EnrolmentPrerequisiteService(
    prisma as never,
    audit as never,
  );
  return { service, prisma, tx, audit };
}

describe('BP-ENROLMENT-CREATE-001 prerequisite authorization', () => {
  describe('refusal: the school policy gates every prerequisite (no default)', () => {
    it('refuses with ENROLMENT_PREREQUISITE_NOT_CONFIGURED while no published policy exists, writing no record', async () => {
      const tx = makeTx({ kinds: null });
      const { service, audit } = makeService({ tx });
      await expect(
        service.authorize(TENANT, ACTOR, dto()),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
      });
      expect(tx.enrolment_prerequisite_records.create).not.toHaveBeenCalled();
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('refuses a kind the published policy does not name with ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED', async () => {
      const tx = makeTx({ kinds: ['ACCEPTED_OFFER'] });
      const { service } = makeService({ tx });
      await expect(
        service.authorize(
          TENANT,
          ACTOR,
          dto({ prerequisite_kind: 'ADMISSION_TEST' }),
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        service.authorize(
          TENANT,
          ACTOR,
          dto({ prerequisite_kind: 'ADMISSION_TEST' }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED' },
      });
      expect(tx.enrolment_prerequisite_records.create).not.toHaveBeenCalled();
    });

    it('reads the policy with tenant, school and published predicates', async () => {
      const tx = makeTx();
      const { service } = makeService({ tx });
      await service.authorize(TENANT, ACTOR, dto());
      expect(
        tx.enrolment_prerequisite_policy_versions.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            status: 'published',
          },
        }),
      );
    });
  });

  describe('scope: tenant and school on every read and write', () => {
    it('OWNER-GRANT-001 BP-ENROLMENT-CREATE-001 refuses a sibling-school grant before any transaction', async () => {
      const { service, prisma } = makeService({
        schools: [OTHER_SCHOOL],
      });
      await expect(service.authorize(TENANT, ACTOR, dto())).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('checks the learner is a live student of this school, tenant and school predicated', async () => {
      const tx = makeTx();
      tx.students.findFirst = jest.fn().mockResolvedValue(null);
      const { service } = makeService({ tx });
      await expect(
        service.authorize(TENANT, ACTOR, dto()),
      ).rejects.toMatchObject({ status: 404 });
      expect(tx.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: LEARNER,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            deleted_at: null,
          }),
        }),
      );
      expect(tx.enrolment_prerequisite_records.create).not.toHaveBeenCalled();
    });
  });

  describe('idempotency: intent_id yields one authorization', () => {
    it('authorizes once, recording the acting user and the audit row on the same transaction', async () => {
      const tx = makeTx();
      const { service, audit } = makeService({ tx });
      const view = await service.authorize(TENANT, ACTOR, dto());

      expect(tx.enrolment_prerequisite_records.create).toHaveBeenCalledTimes(1);
      expect(tx.enrolment_prerequisite_records.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          learner_id: LEARNER,
          prerequisite_kind: 'ACCEPTED_OFFER',
          authorized_by: ACTOR,
          intent_id: INTENT,
        }),
      });
      expect(view).toMatchObject({ id: RECORD, consumed: false });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'CREATE',
          resourceType: 'EnrolmentPrerequisiteRecord',
        }),
        { tx },
      );
    });

    it('replays the same intent with the same content and writes no second record', async () => {
      const tx = makeTx();
      const { service } = makeService({ tx });
      const first = await service.authorize(TENANT, ACTOR, dto());
      tx.enrolment_prerequisite_records.findFirst = jest.fn(async () =>
        recordRow(
          dto(),
          tx.enrolment_prerequisite_records.create.mock.calls[0][0].data
            .request_digest,
        ),
      );
      const replay = await service.authorize(TENANT, ACTOR, dto());
      expect(replay.id).toBe(first.id);
      expect(tx.enrolment_prerequisite_records.create).toHaveBeenCalledTimes(1);
    });

    it('refuses an intent reused for a different learner with ENROLMENT_INTENT_REUSED', async () => {
      const tx = makeTx();
      const { service } = makeService({ tx });
      await service.authorize(TENANT, ACTOR, dto());
      const stored = recordRow(
        dto(),
        tx.enrolment_prerequisite_records.create.mock.calls[0][0].data
          .request_digest,
      );
      tx.enrolment_prerequisite_records.findFirst = jest.fn(async () => stored);
      await expect(
        service.authorize(
          TENANT,
          ACTOR,
          dto({ learner_id: '66666666-6666-4666-8666-666666666666' }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_INTENT_REUSED' },
      });
    });
  });

  describe('FR-022: no application or score input and no side effect beyond the record', () => {
    it('refuses a body that carries an application status or an opaque score (unknown fields rejected)', async () => {
      const body = plainToInstance(CreateEnrolmentPrerequisiteDto, {
        organization_id: SCHOOL,
        learner_id: LEARNER,
        prerequisite_kind: 'ACCEPTED_OFFER',
        intent_id: INTENT,
        application_status: 'enrolled',
        score: 0.97,
      });
      const errors = await validate(body, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      const properties = errors.flatMap((e) =>
        Object.keys(e.constraints ?? {}),
      );
      expect(properties).toContain('whitelistValidation');
      expect(errors.length).toBeGreaterThan(0);
    });

    it('writes only the prerequisite record (the transaction exposes no guardian, invoice or placement table)', async () => {
      const tx = makeTx();
      const { service } = makeService({ tx });
      await service.authorize(TENANT, ACTOR, dto());
      expect(Object.keys(tx).sort()).toEqual(
        [
          '$executeRaw',
          'enrolment_prerequisite_policy_versions',
          'enrolment_prerequisite_records',
          'students',
        ].sort(),
      );
    });
  });
});
