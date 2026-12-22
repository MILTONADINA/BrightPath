/**
 * Feature 08 FR-010: refusals, routes and DTOs of the profile cell lifecycle
 * (persistence is proven by profile-cell-lifecycle.repo-contract.test.ts).
 */
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { DenyingCohortProfileLifecycleAuthority } from './cohort-profile-lifecycle.port';
import {
  CohortProfilesCellDraftDto,
  CohortProfilesCellListQueryDto,
  CohortProfilesCellPublishDto,
} from './dto/cohort-profiles-cells.dto';
import { ProfileCellLifecycleService } from './profile-cell-lifecycle.service';
import { ProfileClaimsService } from './profile-claims.service';
import { ProfileCellsController } from './profile-cells.controller';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

const DRAFTER = '11111111-1111-4111-8111-111111111111';
const APPROVER = '22222222-2222-4222-8222-222222222222';
const DRAFT = '33333333-3333-4333-8333-333333333333';

const named = {
  isNamedDrafter: () => Promise.resolve(true),
  isNamedApprover: () => Promise.resolve(true),
  verifyChangeReceipt: () => Promise.resolve(true),
};

const draftRow = {
  id: DRAFT,
  profile_key: 'p',
  base_version: 0,
  drafted_by: DRAFTER,
  cells: [{ dimension: 'locale', subject: 'en', label: 'English' }],
};

const draftDto = {
  intent_id: 'i-1',
  profile_key: 'p',
  reason: 'review',
  cells: [
    { dimension: 'locale', subject: 'en', label: 'E', status: 'PLANNED' },
  ],
} as never;

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

function harness(authority = named) {
  const prisma = cohortProfilesPrismaDouble();
  // Found by id (the publish path); not by intent id (no replay).
  prisma.profile_cell_drafts.findUnique.mockImplementation(
    (args: { where: { id?: string } }) =>
      Promise.resolve(args.where.id ? draftRow : null),
  );
  const service = new ProfileCellLifecycleService(prisma as never, authority);
  return { prisma, service };
}

describe('FR-010 profile cell lifecycle refusals', () => {
  it('refuses everyone by default, before any read', async () => {
    const { prisma, service } = harness(
      new DenyingCohortProfileLifecycleAuthority(),
    );
    const denied = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };
    await expect(service.draft(DRAFTER, draftDto)).rejects.toMatchObject(
      denied,
    );
    await expect(
      service.publish(APPROVER, DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject(denied);
    await expect(service.listDrafts(APPROVER, {})).rejects.toMatchObject(
      denied,
    );
    await expect(service.listPublications(APPROVER, {})).rejects.toMatchObject(
      denied,
    );
    expect(prisma.profile_cell_drafts.findUnique).not.toHaveBeenCalled();
    expect(prisma.profile_cell_drafts.findMany).not.toHaveBeenCalled();
    expect(prisma.profile_cell_publications.findMany).not.toHaveBeenCalled();
  });

  it('refuses the drafter as publisher and writes nothing', async () => {
    const { prisma, service } = harness();
    await expect(
      service.publish(DRAFTER, DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.NOT_PERMITTED' });
    expect(prisma.profile_cell_publications.create).not.toHaveBeenCalled();
  });

  it('answers not found for an unknown draft', async () => {
    const { prisma, service } = harness();
    prisma.profile_cell_drafts.findUnique.mockResolvedValue(null);
    await expect(
      service.publish(APPROVER, DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
  });

  it('turns a lost race into a conflict, or the winner into the replay', async () => {
    const { prisma, service } = harness();
    prisma.$transaction.mockRejectedValue(unique());
    await expect(
      service.publish(APPROVER, DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.CONFLICT' });
    await expect(service.draft(DRAFTER, draftDto)).rejects.toThrow('dup');
  });

  it('propagates a fault that is not a duplicate', async () => {
    const { prisma, service } = harness();
    prisma.$transaction.mockRejectedValue(new Error('pool down'));
    await expect(
      service.publish(APPROVER, DRAFT, { intent_id: 'i' }),
    ).rejects.toThrow('pool down');
    await expect(service.draft(DRAFTER, draftDto)).rejects.toThrow('pool down');
  });

  it('refuses a replayed intent with another body', async () => {
    const { prisma, service } = harness();
    prisma.profile_cell_drafts.findUnique.mockResolvedValue({
      ...draftRow,
      request_digest: 'other',
    });
    await expect(service.draft(DRAFTER, draftDto)).rejects.toMatchObject({
      code: 'PROFILE.INTENT.CONFLICT',
    });
  });
});

describe('FR-010 readers', () => {
  const claims = () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_members.findFirst.mockResolvedValue({ cohort_key: 'c' });
    prisma.release_manifests.findFirst.mockResolvedValue({
      profile_key: 'p',
      profile_version: 3,
    });
    return { prisma, reader: new ProfileClaimsService(prisma as never) };
  };

  it('shows no cell of a pinned version that is not yet in force', async () => {
    const { prisma, reader } = claims();
    prisma.profile_cell_publications.findFirst.mockResolvedValue({ id: 'x' });
    const view = await reader.claimsForTenant('t');
    expect(view.cells.every((c) => c.status === 'UNAVAILABLE')).toBe(true);
    expect(prisma.profile_cells.findMany).not.toHaveBeenCalled();
  });

  it('reads as before while the publication table is not applied', async () => {
    const { prisma, reader } = claims();
    const missing = new Prisma.PrismaClientKnownRequestError('no table', {
      code: 'P2021',
      clientVersion: 'test',
    });
    prisma.profile_cell_publications.findFirst.mockRejectedValue(missing);
    prisma.profile_cell_publications.findMany.mockRejectedValue(missing);
    await reader.claimsForTenant('t');
    expect(prisma.profile_cells.findMany).toHaveBeenCalled();
    await reader.checkClaims('a', { profile_key: 'p', blocks: [] });
    expect(prisma.profile_cells.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { profile_key: 'p' } }),
    );
  });

  it('propagates a read fault', async () => {
    const { prisma, reader } = claims();
    prisma.profile_cell_publications.findFirst.mockRejectedValue(
      new Error('pool down'),
    );
    await expect(reader.claimsForTenant('t')).rejects.toThrow('pool down');
  });
});

describe('FR-010 routes, DTOs and release refusal', () => {
  const pipe = new BrightPathValidationPipe();
  const parse = (metatype: new () => object, value: unknown, type = 'body') =>
    pipe.transform(value, { type: type as 'body', metatype });
  const good = {
    intent_id: 'i-1',
    profile_key: 'first-school',
    reason: 'review',
    cells: [
      {
        dimension: 'locale',
        subject: 'en',
        label: 'English',
        status: 'EVIDENCED',
        evidence_ref: 'ref',
      },
    ],
  };
  const one = good.cells[0];

  it('accepts a well formed draft, publish and list query', async () => {
    await expect(
      parse(CohortProfilesCellDraftDto, good),
    ).resolves.toBeDefined();
    await expect(
      parse(CohortProfilesCellPublishDto, {
        intent_id: 'i',
        effective_from: '2999-01-01T00:00:00Z',
      }),
    ).resolves.toBeDefined();
    await expect(
      parse(CohortProfilesCellListQueryDto, { limit: '100' }, 'query'),
    ).resolves.toMatchObject({ limit: 100 });
  });

  it.each([
    ['no reason', { ...good, reason: undefined }],
    ['no cells', { ...good, cells: [] }],
    [
      '501 cells',
      {
        ...good,
        cells: Array.from({ length: 501 }, (_, i) => ({
          ...one,
          subject: `s${i}`,
        })),
      },
    ],
    ['duplicate cell', { ...good, cells: [one, one] }],
    [
      'evidenced without evidence',
      { ...good, cells: [{ ...one, evidence_ref: undefined }] },
    ],
    ['unknown dimension', { ...good, cells: [{ ...one, dimension: 'x' }] }],
    ['unknown field', { ...good, profile_version: 3 }],
  ])('refuses a draft with %s', async (_name, value) => {
    await expect(parse(CohortProfilesCellDraftDto, value)).rejects.toThrow();
  });

  it('refuses a page above 100 and a malformed publication', async () => {
    await expect(
      parse(CohortProfilesCellListQueryDto, { limit: '101' }, 'query'),
    ).rejects.toThrow();
    await expect(
      parse(CohortProfilesCellPublishDto, {
        intent_id: 'i',
        effective_from: 'soon',
      }),
    ).rejects.toThrow();
  });

  it('passes the verified principal to the service on every route', async () => {
    const service = {
      draft: jest.fn(),
      publish: jest.fn(),
      listDrafts: jest.fn(),
      listPublications: jest.fn(),
    };
    const controller = new ProfileCellsController(service as never);
    const req = { user: { sub: APPROVER } };
    await controller.draft(req, draftDto);
    await controller.publish(req, { draftId: DRAFT }, { intent_id: 'i' });
    await controller.drafts(req, { limit: 5 });
    await controller.publications(req, {});
    expect(service.draft).toHaveBeenCalledWith(APPROVER, draftDto);
    expect(service.publish).toHaveBeenCalledWith(APPROVER, DRAFT, {
      intent_id: 'i',
    });
    expect(service.listDrafts).toHaveBeenCalledWith(APPROVER, { limit: 5 });
    expect(service.listPublications).toHaveBeenCalledWith(APPROVER, {});
  });

  it.each(['draft', 'publish', 'drafts', 'publications'] as const)(
    'has no success path for %s in a release runtime',
    (handler) => {
      const env = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const context = {
          getHandler: () => ProfileCellsController.prototype[handler],
          getClass: () => ProfileCellsController,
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
