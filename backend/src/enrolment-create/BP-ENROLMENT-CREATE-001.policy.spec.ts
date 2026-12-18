import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UserRole } from '../auth/roles.decorator';
import { CreateEnrolmentPolicyDraftDto } from './dto/create-enrolment-policy-draft.dto';
import { PublishEnrolmentPolicyDto } from './dto/publish-enrolment-policy.dto';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { policyDraftDigest } from './enrolment-policy-helper';
import { loadPublishedPolicy } from './enrolment-create-helper';
import { ENROLMENT_CREATE_CAPABILITY } from './enrolment-grant-scope.helper';
const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

// Row BP-ENROLMENT-CREATE-001 (FR-021; LB-07-ACADEMIC): the school drafts and
// publishes its enrolment-prerequisite policy. Each test fails if the predicate,
// refusal, idempotency rule or in-transaction audit it names is removed.

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const VERSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_VERSION = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const DRAFT_INTENT = '99999999-9999-4999-8999-999999999999';
const PUBLISH_INTENT = '88888888-8888-4888-8888-888888888888';

function draftDto(
  overrides: Partial<CreateEnrolmentPolicyDraftDto> = {},
): CreateEnrolmentPolicyDraftDto {
  return {
    organization_id: SCHOOL,
    prerequisite_kinds: ['ACCEPTED_OFFER'],
    intent_id: DRAFT_INTENT,
    ...overrides,
  };
}

function publishDto(
  overrides: Partial<PublishEnrolmentPolicyDto> = {},
): PublishEnrolmentPolicyDto {
  return { organization_id: SCHOOL, intent_id: PUBLISH_INTENT, ...overrides };
}

type VersionRow = {
  id: string;
  tenant_id: string;
  organization_id: string;
  version_no: number;
  status: string;
  configuration: unknown;
  request_digest: string | null;
  intent_id: string | null;
  publish_intent_id: string | null;
  published_at: Date | null;
  created_at: Date;
};

function versionRow(overrides: Partial<VersionRow> = {}): VersionRow {
  return {
    id: VERSION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version_no: 1,
    status: 'draft',
    configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
    request_digest: policyDraftDigest(draftDto()),
    intent_id: DRAFT_INTENT,
    publish_intent_id: null,
    published_at: null,
    created_at: new Date('2026-11-10T08:00:00.000Z'),
    ...overrides,
  };
}

/** Transaction surface: policy versions, the publish function and the audit writer only. */
function makeTx(options: { current?: VersionRow | null } = {}) {
  const published = versionRow({
    status: 'published',
    publish_intent_id: PUBLISH_INTENT,
    published_at: new Date('2026-11-10T08:05:00.000Z'),
  });
  const findFirst = jest.fn(
    async (args: { where: Record<string, unknown> }) => {
      if ('publish_intent_id' in args.where) return null;
      if ('intent_id' in args.where) return null;
      if ('id' in args.where) {
        return options.current === undefined ? versionRow() : options.current;
      }
      return null;
    },
  );
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    enrolment_prerequisite_policy_versions: {
      findFirst,
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) =>
        versionRow({
          id: VERSION,
          version_no: 1,
          status: 'draft',
          configuration: data.configuration,
          request_digest: data.request_digest as string,
          intent_id: data.intent_id as string,
        }),
      ),
    },
    __published: published,
    __findFirst: findFirst,
  };
}

type Tx = ReturnType<typeof makeTx>;

/** The lock also uses $executeRaw; only the publish-function call counts as publication. */
function publishCalls(tx: Tx) {
  return tx.$executeRaw.mock.calls.filter((call) =>
    (call[0] as { strings: string[] }).strings
      .join('')
      .includes('enrolment_prerequisite_policy_publish'),
  );
}

function makeService(
  options: {
    roles?: Array<{ role: string; organization_id: string | null }>;
    schools?: string[];
    tx?: Tx;
  } = {},
) {
  const tx = options.tx ?? makeTx();
  // OWNER-GRANT-001: authority is the caller's current school grants of
  // BP-ENROLMENT-CREATE-001; role rows stay present to show they grant nothing.
  schoolCapabilityGrants.mockReset();
  schoolCapabilityGrants.mockResolvedValue(
    (options.schools ?? [SCHOOL]).map((organizationId) => ({ organizationId })),
  );
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          options.roles ?? [{ role: UserRole.ADMIN, organization_id: null }],
        ),
    },
    $transaction: jest.fn((fn: (client: Tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new EnrolmentPolicyService(prisma as never, audit as never);
  return { service, prisma, tx, audit };
}

describe('BP-ENROLMENT-CREATE-001 enrolment-prerequisite policy', () => {
  describe('DTO: the school supplies the kinds; there is no default', () => {
    it('refuses a draft with no prerequisite kinds (no default is ever written)', async () => {
      const dto = plainToInstance(CreateEnrolmentPolicyDraftDto, {
        organization_id: SCHOOL,
        prerequisite_kinds: [],
        intent_id: DRAFT_INTENT,
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('prerequisite_kinds');
    });

    it('refuses a kind that is not an upper-case code', async () => {
      const dto = plainToInstance(CreateEnrolmentPolicyDraftDto, {
        organization_id: SCHOOL,
        prerequisite_kinds: ['accepted offer'],
        intent_id: DRAFT_INTENT,
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('prerequisite_kinds');
    });

    it('accepts one school-supplied kind', async () => {
      const dto = plainToInstance(CreateEnrolmentPolicyDraftDto, draftDto());
      expect(await validate(dto)).toHaveLength(0);
    });
  });

  describe('draft: scoped, idempotent, audited in the same transaction', () => {
    it('creates version 1 as a draft with the school kinds, scoped to the actor school', async () => {
      const { service, tx, audit, prisma } = makeService();
      const view = await service.draft(TENANT, ACTOR, draftDto());

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(
        tx.enrolment_prerequisite_policy_versions.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          version_no: 1,
          status: 'draft',
          configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
          intent_id: DRAFT_INTENT,
          request_digest: policyDraftDigest(draftDto()),
        }),
      });
      expect(view).toMatchObject({
        status: 'draft',
        version_no: 1,
        prerequisite_kinds: ['ACCEPTED_OFFER'],
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          userId: ACTOR,
          action: 'CREATE',
          resourceType: 'EnrolmentPrerequisitePolicy',
          schoolId: SCHOOL,
        }),
        { tx },
      );
    });

    it('replays the same intent with the same content and writes no second draft', async () => {
      const replay = versionRow();
      const tx = makeTx();
      tx.enrolment_prerequisite_policy_versions.findFirst = jest.fn(
        async (args: { where: Record<string, unknown> }) =>
          'intent_id' in args.where ? replay : null,
      );
      const { service, audit } = makeService({ tx });
      const view = await service.draft(TENANT, ACTOR, draftDto());

      expect(view.id).toBe(VERSION);
      expect(
        tx.enrolment_prerequisite_policy_versions.create,
      ).not.toHaveBeenCalled();
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('refuses an intent reused for different kinds with ENROLMENT_POLICY_INTENT_REUSED', async () => {
      const tx = makeTx();
      tx.enrolment_prerequisite_policy_versions.findFirst = jest.fn(async () =>
        versionRow({ request_digest: policyDraftDigest(draftDto()) }),
      );
      const { service } = makeService({ tx });
      await expect(
        service.draft(
          TENANT,
          ACTOR,
          draftDto({ prerequisite_kinds: ['ADMISSION_TEST'] }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_POLICY_INTENT_REUSED' },
      });
      expect(
        tx.enrolment_prerequisite_policy_versions.create,
      ).not.toHaveBeenCalled();
    });

    it('OWNER-GRANT-001 reads the current BP-ENROLMENT-CREATE-001 grants of the caller in the tenant', async () => {
      const { service } = makeService();
      await service.draft(TENANT, ACTOR, draftDto());
      expect(schoolCapabilityGrants).toHaveBeenCalledWith(expect.anything(), {
        tenantId: TENANT,
        principalId: ACTOR,
        capabilities: [ENROLMENT_CREATE_CAPABILITY],
      });
    });

    it('refuses a sibling-school grant before any transaction', async () => {
      const { service, prisma } = makeService({ schools: [OTHER_SCHOOL] });
      await expect(service.draft(TENANT, ACTOR, draftDto())).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses a tenant-wide ADMIN role label with no current grant (role labels never authorize)', async () => {
      const { service, prisma } = makeService({
        roles: [{ role: UserRole.ADMIN, organization_id: null }],
        schools: [],
      });
      await expect(service.draft(TENANT, ACTOR, draftDto())).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('publish: deliberate, validated, immutable, idempotent', () => {
    it('publishes a draft through the database function with tenant, school, version, actor and intent, and audits in the transaction', async () => {
      const tx = makeTx();
      tx.enrolment_prerequisite_policy_versions.findFirst = jest
        .fn()
        .mockResolvedValueOnce(null) // publish intent replay
        .mockResolvedValueOnce(versionRow()) // draft, scoped
        .mockResolvedValueOnce(tx.__published); // reload after publish
      const { service, audit } = makeService({ tx });

      const view = await service.publish(TENANT, ACTOR, VERSION, publishDto());

      const calls = publishCalls(tx);
      expect(calls).toHaveLength(1);
      const sql = calls[0][0] as { values: unknown[] };
      expect(sql.values).toEqual(
        expect.arrayContaining([
          TENANT,
          SCHOOL,
          VERSION,
          ACTOR,
          PUBLISH_INTENT,
        ]),
      );
      expect(view).toMatchObject({ status: 'published', version_no: 1 });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          action: 'UPDATE',
          resourceId: VERSION,
          changes: expect.objectContaining({ status: 'published' }),
        }),
        { tx },
      );
    });

    it('reads the draft with tenant and school predicates (a version of another school is not found)', async () => {
      const tx = makeTx({ current: null });
      const { service } = makeService({ tx });
      await expect(
        service.publish(TENANT, ACTOR, VERSION, publishDto()),
      ).rejects.toMatchObject({ status: 404 });
      expect(tx.__findFirst).toHaveBeenCalledWith({
        where: { id: VERSION, tenant_id: TENANT, organization_id: SCHOOL },
      });
      expect(publishCalls(tx)).toHaveLength(0);
    });

    it('refuses to publish a version that is not a draft (ENROLMENT_POLICY_NOT_DRAFT) and runs no publish function', async () => {
      const tx = makeTx({
        current: versionRow({
          status: 'published',
          publish_intent_id: 'x' as never,
        }),
      });
      const { service, audit } = makeService({ tx });
      await expect(
        service.publish(TENANT, ACTOR, VERSION, publishDto()),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_POLICY_NOT_DRAFT' },
      });
      expect(publishCalls(tx)).toHaveLength(0);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('replays the same publish intent and returns the same version with no second publication', async () => {
      const tx = makeTx();
      tx.enrolment_prerequisite_policy_versions.findFirst = jest.fn(async () =>
        versionRow({ status: 'superseded', publish_intent_id: PUBLISH_INTENT }),
      );
      const { service, audit } = makeService({ tx });
      const view = await service.publish(TENANT, ACTOR, VERSION, publishDto());

      expect(view.id).toBe(VERSION);
      expect(publishCalls(tx)).toHaveLength(0);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('refuses a publish intent already used for another version with ENROLMENT_POLICY_PUBLISH_INTENT_REUSED', async () => {
      const tx = makeTx();
      tx.enrolment_prerequisite_policy_versions.findFirst = jest.fn(async () =>
        versionRow({ id: OTHER_VERSION, publish_intent_id: PUBLISH_INTENT }),
      );
      const { service } = makeService({ tx });
      await expect(
        service.publish(TENANT, ACTOR, VERSION, publishDto()),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_POLICY_PUBLISH_INTENT_REUSED' },
      });
      expect(publishCalls(tx)).toHaveLength(0);
    });

    it('maps a database refusal on an invalid draft to ENROLMENT_POLICY_NOT_PUBLISHABLE', async () => {
      const tx = makeTx();
      tx.enrolment_prerequisite_policy_versions.findFirst = jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(versionRow());
      tx.$executeRaw = jest.fn(async (sql: { strings: string[] }) => {
        if (
          sql.strings.join('').includes('enrolment_prerequisite_policy_publish')
        ) {
          throw new Error('enrolment.policy_kind_invalid');
        }
        return 0;
      });
      const { service, audit } = makeService({ tx });
      await expect(
        service.publish(TENANT, ACTOR, VERSION, publishDto()),
      ).rejects.toMatchObject({
        response: { code: 'ENROLMENT_POLICY_NOT_PUBLISHABLE' },
      });
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('refuses a school ADMIN role label with no current grant before any transaction', async () => {
      const { service, prisma } = makeService({
        roles: [{ role: UserRole.ADMIN, organization_id: SCHOOL }],
        schools: [],
      });
      await expect(
        service.publish(TENANT, ACTOR, VERSION, publishDto()),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('linkage: a published policy is what enrolment create reads', () => {
    it('loads the published kinds that enrolment create requires (the refusal no longer applies)', async () => {
      const tx = {
        enrolment_prerequisite_policy_versions: {
          findFirst: jest.fn().mockResolvedValue({
            id: VERSION,
            configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
          }),
        },
      };
      const policy = await loadPublishedPolicy(tx as never, TENANT, SCHOOL);
      expect(policy).toEqual({
        id: VERSION,
        prerequisiteKinds: ['ACCEPTED_OFFER'],
      });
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
});
