/**
 * Feature 08 FR-011: refusals, readers, routes and DTOs of the membership
 * lifecycle (persistence is proven by the repo-contract test).
 */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Prisma } from '@prisma/client';
import {
  built,
  injectedPrisma,
} from '../auth/duty-conflicts/injected-double.spec-helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { CohortMembershipSignedChangeService } from './cohort-membership-signed-change.service';
import { CohortMembershipLifecycleService } from './cohort-membership-lifecycle.service';
import { CohortMembershipsController } from './cohort-memberships.controller';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  DenyingCohortProfileLifecycleAuthority,
} from './cohort-profile-lifecycle.port';
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
import { PrismaService } from '../prisma/prisma.service';
import { requestDigest } from './cohort-profiles-schema';
import {
  CohortProfilesMembershipDraftDto,
  CohortProfilesMembershipListQueryDto,
  CohortProfilesMembershipPublishDto,
} from './dto/cohort-profiles-membership.dto';
import {
  findActiveCohortKey,
  listCohortMembers,
} from './release-control-read.helper';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

const DRAFTER = '11111111-1111-4111-8111-111111111111';
const APPROVER = '22222222-2222-4222-8222-222222222222';
const DRAFT = '33333333-3333-4333-8333-333333333333';
const TENANT = '44444444-4444-4444-8444-444444444444';

const named = {
  isNamedDrafter: () => Promise.resolve(true),
  isNamedApprover: () => Promise.resolve(true),
  verifyChangeReceipt: () => Promise.resolve(true),
};

const draftRow = {
  id: DRAFT,
  tenant_id: TENANT,
  cohort_key: 'c',
  status: 'ACTIVE',
  base_version: 0,
  drafted_by: DRAFTER,
};

const draftDto: CohortProfilesMembershipDraftDto = {
  intent_id: 'i-1',
  tenant_id: TENANT,
  cohort_key: 'c',
  status: 'ACTIVE',
  reason: 'review',
};

const list = { tenant_id: TENANT };
const publishDto = { intent_id: 'i', tenant_id: TENANT, receipt_ref: 'r' };

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('db', {
    code,
    clientVersion: 'test',
  });

async function harness(authority = named) {
  const prisma = cohortProfilesPrismaDouble();
  // Found by id and tenant (the publish path); not by intent id (no replay).
  prisma.cohort_membership_drafts.findFirst.mockImplementation(
    (args: {
      where: { id?: string; cohort_key?: string; tenant_id: string };
    }) =>
      Promise.resolve(
        (args.where.id || args.where.cohort_key) &&
          args.where.tenant_id === TENANT
          ? draftRow
          : null,
      ),
  );
  const service = new CohortMembershipLifecycleService(
    await injectedPrisma(prisma),
    authority,
    { hasFreshElevation: () => Promise.resolve(true) },
  );
  return { prisma, service };
}

describe('FR-011 membership lifecycle refusals', () => {
  it('refuses everyone by default, before any read', async () => {
    const { prisma, service } = await harness(
      new DenyingCohortProfileLifecycleAuthority(),
    );
    const denied = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };
    await expect(service.draft(DRAFTER, draftDto)).rejects.toMatchObject(
      denied,
    );
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject(denied);
    await expect(service.listDrafts(APPROVER, list)).rejects.toMatchObject(
      denied,
    );
    await expect(service.listVersions(APPROVER, list)).rejects.toMatchObject(
      denied,
    );
    expect(prisma.cohort_membership_drafts.findFirst).not.toHaveBeenCalled();
    expect(prisma.cohort_membership_drafts.findMany).not.toHaveBeenCalled();
    expect(prisma.cohort_membership_versions.findMany).not.toHaveBeenCalled();
    await expect(
      new DenyingCohortProfileLifecycleAuthority().verifyChangeReceipt(),
    ).resolves.toBe(false);
  });

  it('refuses the drafter and an unverified receipt, writing nothing', async () => {
    const verifyChangeReceipt = jest.fn().mockResolvedValue(false);
    const { prisma, service } = await harness({
      ...named,
      verifyChangeReceipt,
    });
    const refused = { code: 'RELEASE.TRANSITION.NOT_PERMITTED' };
    await expect(
      service.publish(DRAFTER, DRAFT, publishDto),
    ).rejects.toMatchObject(refused);
    expect(verifyChangeReceipt).not.toHaveBeenCalled();
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject(refused);
    expect(verifyChangeReceipt).toHaveBeenCalledWith(
      { draft_id: DRAFT, tenant_id: TENANT, cohort_key: 'c', status: 'ACTIVE' },
      'r',
      // Read inside the publishing transaction.
      expect.anything(),
    );
    expect(prisma.cohort_membership_versions.create).not.toHaveBeenCalled();
  });

  it('answers not found for an unknown draft or tenant', async () => {
    const { prisma, service } = await harness();
    prisma.$transaction.mockRejectedValue(prismaError('P2003'));
    await expect(service.draft(DRAFTER, draftDto)).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    prisma.cohort_membership_drafts.findFirst.mockResolvedValue(null);
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
  });

  it('turns a lost race into a conflict and keeps other faults', async () => {
    const { prisma, service } = await harness();
    prisma.$transaction.mockRejectedValue(prismaError('P2002'));
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.CONFLICT' });
    // Neither found nor writable: the intent belongs to another tenant.
    await expect(service.draft(DRAFTER, draftDto)).rejects.toMatchObject({
      code: 'PROFILE.INTENT.CONFLICT',
    });
    prisma.$transaction.mockRejectedValue(new Error('pool down'));
    await expect(service.draft(DRAFTER, draftDto)).rejects.toThrow('pool down');
    await expect(service.publish(APPROVER, DRAFT, publishDto)).rejects.toThrow(
      'pool down',
    );
  });

  it('returns the winner of a lost race as the replay', async () => {
    const { prisma, service } = await harness();
    let digest = '';
    prisma.$transaction.mockImplementation(() =>
      Promise.reject(prismaError('P2002')),
    );
    for (const table of [
      prisma.cohort_membership_drafts,
      prisma.cohort_membership_versions,
    ]) {
      const base = table.findFirst.getMockImplementation();
      let lookups = 0;
      table.findFirst.mockImplementation(
        (args: { where: { intent_id?: string } }) => {
          if (!args.where.intent_id) return base?.(args);
          lookups += 1;
          return Promise.resolve(
            lookups % 2 ? null : { id: 'winner', request_digest: digest },
          );
        },
      );
    }
    digest = requestDigest('cohort.membership.draft', {
      ...draftDto,
      actorId: DRAFTER,
    });
    await expect(service.draft(DRAFTER, draftDto)).resolves.toMatchObject({
      id: 'winner',
    });
    digest = requestDigest('cohort.membership.publish', {
      ...publishDto,
      draftId: DRAFT,
      actorId: APPROVER,
    });
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).resolves.toMatchObject({ id: 'winner' });
  });
});

/** The latest published version; no replay is found by intent id. */
function latest(
  prisma: ReturnType<typeof cohortProfilesPrismaDouble>,
  version: number,
) {
  prisma.cohort_membership_versions.findFirst.mockImplementation(
    (args: { where: { intent_id?: string } }) =>
      Promise.resolve(args.where.intent_id ? null : { version }),
  );
}

describe('FR-011 writes and lists', () => {
  it('drafts on the latest version of that tenant and cohort', async () => {
    const { prisma, service } = await harness();
    latest(prisma, 2);
    prisma.cohort_membership_drafts.create.mockResolvedValue({ id: DRAFT });
    await expect(service.draft(DRAFTER, draftDto)).resolves.toEqual({
      id: DRAFT,
    });
    expect(prisma.cohort_membership_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, cohort_key: 'c' },
      }),
    );
    expect(prisma.cohort_membership_drafts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ base_version: 2 }) as unknown,
      }),
    );
  });

  it('publishes the next version and refuses a stale base', async () => {
    const { prisma, service } = await harness();
    prisma.cohort_membership_versions.create.mockResolvedValue({
      id: 'v',
      version: 1,
    });
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).resolves.toMatchObject({ id: 'v' });
    expect(prisma.cohort_membership_versions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          version: 1,
          approved_by: APPROVER,
          receipt_ref: 'r',
        }) as unknown,
      }),
    );
    expect(prisma.control_plane_audit_facts.create).toHaveBeenCalled();
    latest(prisma, 1);
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.CONFLICT' });
  });

  it.each([
    [{}, 26],
    [{ limit: 1 }, 2],
    [{ limit: 5000 }, 101],
  ])('reads one row past the page on both lists (%j)', async (page, take) => {
    const { prisma, service } = await harness();
    const tables = [
      prisma.cohort_membership_drafts,
      prisma.cohort_membership_versions,
    ];
    for (const table of tables) table.findMany.mockResolvedValue([]);
    await service.listDrafts(APPROVER, { tenant_id: TENANT, ...page });
    await service.listVersions(APPROVER, { tenant_id: TENANT, ...page });
    for (const table of tables) {
      expect(table.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take }),
      );
    }
  });

  it('pages both lists with the asked tenant predicate', async () => {
    const { prisma, service } = await harness();
    prisma.cohort_membership_drafts.findMany.mockResolvedValue([{ id: 'a' }]);
    prisma.cohort_membership_versions.findMany.mockResolvedValue([{ id: 'a' }]);
    const page = { items: [{ id: 'a' }], next_cursor: null };
    const query = { tenant_id: TENANT };
    await expect(service.listDrafts(APPROVER, query)).resolves.toEqual(page);
    await expect(service.listVersions(APPROVER, query)).resolves.toEqual(page);
    for (const table of [
      prisma.cohort_membership_drafts,
      prisma.cohort_membership_versions,
    ]) {
      expect(table.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, cohort_key: undefined },
        }),
      );
    }
  });
});

/**
 * Feature 53 FR-004: `tenant_id` names the subject of a control-plane record. It
 * is honoured only for a person named at platform scope; a name held anywhere
 * else opens no tenant, neither their own nor another.
 */
describe('FR-004 the tenant named in a membership request is checked', () => {
  it('refuses a person with no platform name for every tenant, before any read', async () => {
    const asked: string[] = [];
    const namedElsewhere = (scope: string) => {
      asked.push(scope);
      return Promise.resolve(scope !== 'platform');
    };
    const { prisma, service } = await harness({
      ...named,
      isNamedDrafter: namedElsewhere,
      isNamedApprover: namedElsewhere,
    });
    const denied = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };
    for (const tenant_id of [TENANT, DRAFT]) {
      await expect(
        service.draft(DRAFTER, { ...draftDto, tenant_id }),
      ).rejects.toMatchObject(denied);
      await expect(
        service.publish(APPROVER, DRAFT, { ...publishDto, tenant_id }),
      ).rejects.toMatchObject(denied);
      await expect(
        service.listDrafts(APPROVER, { tenant_id }),
      ).rejects.toMatchObject(denied);
      await expect(
        service.listVersions(APPROVER, { tenant_id }),
      ).rejects.toMatchObject(denied);
    }
    expect(new Set(asked)).toEqual(new Set(['platform']));
    expect(prisma.cohort_membership_drafts.findFirst).not.toHaveBeenCalled();
    expect(prisma.cohort_membership_drafts.findMany).not.toHaveBeenCalled();
    expect(prisma.cohort_membership_versions.findMany).not.toHaveBeenCalled();
  });
});

describe('FR-011 replays', () => {
  it('returns the committed row of a replayed draft and publication', async () => {
    const { prisma, service } = await harness();
    prisma.cohort_membership_drafts.findFirst.mockResolvedValue({
      id: 'd',
      request_digest: requestDigest('cohort.membership.draft', {
        ...draftDto,
        actorId: DRAFTER,
      }),
    });
    prisma.cohort_membership_versions.findFirst.mockResolvedValue({
      id: 'v',
      request_digest: requestDigest('cohort.membership.publish', {
        ...publishDto,
        draftId: DRAFT,
        actorId: APPROVER,
      }),
    });
    await expect(service.draft(DRAFTER, draftDto)).resolves.toMatchObject({
      id: 'd',
    });
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).resolves.toMatchObject({ id: 'v' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('FR-011 readers', () => {
  it('asks only for the tenant it was given', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await findActiveCohortKey(await injectedPrisma(prisma), TENANT);
    expect(
      prisma.cohort_membership_versions.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT });
    expect(prisma.cohort_members.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, status: 'ACTIVE' },
      }),
    );
  });

  it.each([
    ['the newer legacy row', 2000, 'legacy'],
    ['the newer version', 1000, 'versioned'],
  ])('picks %s', async (_name, legacyAt, expected) => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_membership_versions.findMany.mockResolvedValue([
      {
        cohort_key: 'versioned',
        status: 'ACTIVE',
        effective_from: new Date(1500),
      },
    ]);
    prisma.cohort_members.findFirst.mockResolvedValue({
      cohort_key: 'legacy',
      created_at: new Date(legacyAt),
    });
    const reader = await injectedPrisma(prisma);
    expect(await findActiveCohortKey(reader, TENANT)).toBe(expected);
  });

  it('reads as before while the version table is not applied', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const missing = prismaError('P2021');
    prisma.cohort_membership_versions.findMany.mockRejectedValue(missing);
    prisma.$queryRaw.mockRejectedValue(missing);
    prisma.cohort_members.findFirst.mockResolvedValue({ cohort_key: 'legacy' });
    const reader = await injectedPrisma(prisma);
    expect(await findActiveCohortKey(reader, TENANT)).toBe('legacy');
    await listCohortMembers(reader, {});
    expect(prisma.cohort_members.findMany).toHaveBeenCalled();
  });

  it('pages the merged list once a version is in force', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ one: 1 }])
      .mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }]);
    const reader = await injectedPrisma(prisma);
    await expect(
      listCohortMembers(reader, { limit: 1, cursor: DRAFT }),
    ).resolves.toEqual({
      items: [{ id: 'a' }],
      next_cursor: 'a',
      pagination: 'LIVE_KEYSET',
    });
    expect(prisma.cohort_members.findMany).not.toHaveBeenCalled();
  });
});

describe('FR-011 routes, DTOs and release refusal', () => {
  const pipe = new BrightPathValidationPipe();
  const parse = (metatype: new () => object, value: unknown, type = 'body') =>
    pipe.transform(value, { type: type as 'body', metatype });
  const good = { ...draftDto };

  it('accepts a well formed draft, publication and list query', async () => {
    await expect(
      parse(CohortProfilesMembershipDraftDto, good),
    ).resolves.toBeDefined();
    await expect(
      parse(CohortProfilesMembershipPublishDto, publishDto),
    ).resolves.toBeDefined();
    await expect(
      parse(
        CohortProfilesMembershipListQueryDto,
        { tenant_id: TENANT, limit: '100' },
        'query',
      ),
    ).resolves.toMatchObject({ limit: 100 });
  });

  it.each([
    ['a non uuid tenant', { tenant_id: 'x' }],
    ['an unknown status', { status: 'PAUSED' }],
    ['a blank reason', { reason: '  ' }],
    ['a bad cohort key', { cohort_key: 'Coh 1' }],
    ['an unknown field', { approved_by: APPROVER }],
  ])('refuses a draft with %s', async (_name, patch) => {
    await expect(
      parse(CohortProfilesMembershipDraftDto, { ...good, ...patch }),
    ).rejects.toThrow();
  });

  it('finds no draft of another tenant', async () => {
    const { prisma, service } = await harness();
    await expect(
      service.publish(APPROVER, DRAFT, { ...publishDto, tenant_id: DRAFT }),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
    expect(prisma.cohort_membership_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a publication without a receipt and a page above 100', async () => {
    await expect(
      parse(CohortProfilesMembershipListQueryDto, {}, 'query'),
    ).rejects.toThrow();
    await expect(
      parse(CohortProfilesMembershipPublishDto, { intent_id: 'i' }),
    ).rejects.toThrow();
    await expect(
      parse(CohortProfilesMembershipListQueryDto, { limit: '101' }, 'query'),
    ).rejects.toThrow();
  });

  it('passes the verified principal to the service on every route', async () => {
    const service = {
      draft: jest.fn(),
      publish: jest.fn(),
      listDrafts: jest.fn(),
      listVersions: jest.fn(),
    };
    // Argument forwarding only. The HTTP roster contract exercises the guards.
    const controller = await built(
      CohortMembershipsController,
      [CohortMembershipLifecycleService, service],
      [CohortMembershipSignedChangeService, {}],
      [COHORT_PROFILE_LIFECYCLE_AUTHORITY, named],
      [COHORT_PROFILE_STEP_UP, {}],
      [PrismaService, {}],
    );
    const req = { user: { sub: APPROVER } };
    await controller.draft(req, draftDto);
    await controller.publish(req, { draftId: DRAFT }, publishDto);
    await controller.drafts(req, list);
    await controller.versions(req, list);
    expect(service.draft).toHaveBeenCalledWith(APPROVER, draftDto, req);
    expect(service.publish).toHaveBeenCalledWith(
      APPROVER,
      DRAFT,
      publishDto,
      req,
    );
    expect(service.listDrafts).toHaveBeenCalledWith(APPROVER, list);
    expect(service.listVersions).toHaveBeenCalledWith(APPROVER, list);
  });

  it.each(['draft', 'publish', 'drafts', 'versions', 'signedChanges'] as const)(
    'has no success path for %s in a release runtime',
    (handler) => {
      const env = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const context = new ExecutionContextHost(
          [],
          CohortMembershipsController,
          CohortMembershipsController.prototype[handler],
        );
        expect(() =>
          new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
        ).toThrow();
      } finally {
        process.env.NODE_ENV = env;
      }
    },
  );
});
