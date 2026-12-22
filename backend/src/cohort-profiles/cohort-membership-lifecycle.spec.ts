/**
 * Feature 08 FR-011: refusals, readers, routes and DTOs of the membership
 * lifecycle (persistence is proven by the repo-contract test).
 */
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { CohortMembershipLifecycleService } from './cohort-membership-lifecycle.service';
import { CohortMembershipsController } from './cohort-memberships.controller';
import { DenyingCohortProfileLifecycleAuthority } from './cohort-profile-lifecycle.port';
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

const draftDto = {
  intent_id: 'i-1',
  tenant_id: TENANT,
  cohort_key: 'c',
  status: 'ACTIVE',
  reason: 'review',
} as never;

const publishDto = { intent_id: 'i', receipt_ref: 'r' };

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('db', {
    code,
    clientVersion: 'test',
  });

function harness(authority = named) {
  const prisma = cohortProfilesPrismaDouble();
  prisma.cohort_membership_drafts.findUnique.mockImplementation(
    (args: { where: { id?: string } }) =>
      Promise.resolve(args.where.id ? draftRow : null),
  );
  const service = new CohortMembershipLifecycleService(
    prisma as never,
    authority,
  );
  return { prisma, service };
}

describe('FR-011 membership lifecycle refusals', () => {
  it('refuses everyone by default, before any read', async () => {
    const { prisma, service } = harness(
      new DenyingCohortProfileLifecycleAuthority(),
    );
    const denied = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };
    await expect(service.draft(DRAFTER, draftDto)).rejects.toMatchObject(
      denied,
    );
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject(denied);
    await expect(service.listDrafts(APPROVER, {})).rejects.toMatchObject(
      denied,
    );
    await expect(service.listVersions(APPROVER, {})).rejects.toMatchObject(
      denied,
    );
    expect(prisma.cohort_membership_drafts.findUnique).not.toHaveBeenCalled();
    expect(prisma.cohort_membership_drafts.findMany).not.toHaveBeenCalled();
    expect(prisma.cohort_membership_versions.findMany).not.toHaveBeenCalled();
    await expect(
      new DenyingCohortProfileLifecycleAuthority().verifyChangeReceipt(),
    ).resolves.toBe(false);
  });

  it('refuses the drafter and an unverified receipt, writing nothing', async () => {
    const verifyChangeReceipt = jest.fn().mockResolvedValue(false);
    const { prisma, service } = harness({ ...named, verifyChangeReceipt });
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
    );
    expect(prisma.cohort_membership_versions.create).not.toHaveBeenCalled();
  });

  it('answers not found for an unknown draft or tenant', async () => {
    const { prisma, service } = harness();
    prisma.$transaction.mockRejectedValue(prismaError('P2003'));
    await expect(service.draft(DRAFTER, draftDto)).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    prisma.cohort_membership_drafts.findUnique.mockResolvedValue(null);
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
  });

  it('turns a lost race into a conflict and keeps other faults', async () => {
    const { prisma, service } = harness();
    prisma.$transaction.mockRejectedValue(prismaError('P2002'));
    await expect(
      service.publish(APPROVER, DRAFT, publishDto),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.CONFLICT' });
    await expect(service.draft(DRAFTER, draftDto)).rejects.toThrow('db');
    prisma.$transaction.mockRejectedValue(new Error('pool down'));
    await expect(service.draft(DRAFTER, draftDto)).rejects.toThrow('pool down');
    await expect(service.publish(APPROVER, DRAFT, publishDto)).rejects.toThrow(
      'pool down',
    );
  });

  it('returns the winner of a lost race as the replay', async () => {
    const { prisma, service } = harness();
    let digest = '';
    prisma.$transaction.mockImplementation(() =>
      Promise.reject(prismaError('P2002')),
    );
    for (const table of [
      prisma.cohort_membership_drafts,
      prisma.cohort_membership_versions,
    ]) {
      const base = table.findUnique.getMockImplementation()!;
      let lookups = 0;
      table.findUnique.mockImplementation(
        (args: { where: { id?: string } }) => {
          if (args.where.id) return base(args);
          lookups += 1;
          return Promise.resolve(
            lookups % 2 ? null : { id: 'winner', request_digest: digest },
          );
        },
      );
    }
    digest = requestDigest('cohort.membership.draft', {
      ...(draftDto as object),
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

describe('FR-011 readers', () => {
  it('asks only for the tenant it was given', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await findActiveCohortKey(prisma as never, TENANT);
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
    expect(await findActiveCohortKey(prisma as never, TENANT)).toBe(expected);
  });

  it('reads as before while the version table is not applied', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const missing = prismaError('P2021');
    prisma.cohort_membership_versions.findMany.mockRejectedValue(missing);
    prisma.cohort_membership_versions.findFirst.mockRejectedValue(missing);
    prisma.cohort_members.findFirst.mockResolvedValue({ cohort_key: 'legacy' });
    expect(await findActiveCohortKey(prisma as never, TENANT)).toBe('legacy');
    await listCohortMembers(prisma as never, {});
    expect(prisma.cohort_members.findMany).toHaveBeenCalled();
  });

  it('pages the merged list once a version is in force', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_membership_versions.findFirst.mockResolvedValue({ id: 'v' });
    prisma.$queryRaw.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    await expect(
      listCohortMembers(prisma as never, { limit: 1, cursor: DRAFT }),
    ).resolves.toEqual({ items: [{ id: 'a' }], next_cursor: 'a' });
    expect(prisma.cohort_members.findMany).not.toHaveBeenCalled();
  });
});

describe('FR-011 routes, DTOs and release refusal', () => {
  const pipe = new BrightPathValidationPipe();
  const parse = (metatype: new () => object, value: unknown, type = 'body') =>
    pipe.transform(value, { type: type as 'body', metatype });
  const good = draftDto as Record<string, unknown>;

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

  it('refuses a publication without a receipt and a page above 100', async () => {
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
    const controller = new CohortMembershipsController(service as never);
    const req = { user: { sub: APPROVER } };
    await controller.draft(req, draftDto);
    await controller.publish(req, { draftId: DRAFT }, publishDto);
    await controller.drafts(req, { limit: 5 });
    await controller.versions(req, {});
    expect(service.draft).toHaveBeenCalledWith(APPROVER, draftDto);
    expect(service.publish).toHaveBeenCalledWith(APPROVER, DRAFT, publishDto);
    expect(service.listDrafts).toHaveBeenCalledWith(APPROVER, { limit: 5 });
    expect(service.listVersions).toHaveBeenCalledWith(APPROVER, {});
  });

  it.each(['draft', 'publish', 'drafts', 'versions'] as const)(
    'has no success path for %s in a release runtime',
    (handler) => {
      const env = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const context = {
          getHandler: () => CohortMembershipsController.prototype[handler],
          getClass: () => CohortMembershipsController,
        } as unknown as ExecutionContext;
        expect(() =>
          new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
        ).toThrow();
      } finally {
        process.env.NODE_ENV = env;
      }
    },
  );
});
