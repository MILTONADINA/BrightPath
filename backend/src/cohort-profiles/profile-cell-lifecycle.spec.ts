/**
 * Feature 08 FR-010: refusals, routes and DTOs of the profile cell lifecycle
 * (persistence is proven by profile-cell-lifecycle.repo-contract.test.ts).
 */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Prisma } from '@prisma/client';
import {
  builtController,
  injectedPrisma,
} from '../auth/duty-conflicts/injected-double.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  DenyingCohortProfileLifecycleAuthority,
  PROFILE_CELL_OPERATOR_AUTHORITY,
} from './cohort-profile-lifecycle.port';
import { requestDigest } from './cohort-profiles-schema';
import {
  CohortProfilesCellDraftDto,
  CohortProfilesCellListQueryDto,
  CohortProfilesCellPublishDto,
} from './dto/cohort-profiles-cells.dto';
import { ProfileCellLifecycleService } from './profile-cell-lifecycle.service';
import { ProfileClaimsService } from './profile-claims.service';
import { PrismaService } from '../prisma/prisma.service';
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
  cell_count: 1,
  draft_cells: [
    {
      dimension: 'locale',
      subject: 'en',
      label: 'English',
      status: 'PLANNED',
      evidence_ref: null,
      owner: null,
    },
  ],
};

const person = (principalId: string) => ({
  principalId,
  sessionId: 's-1',
  impersonated: false,
});

const operator = {
  isPlatformOperator: () => Promise.resolve(true),
  hasFreshStepUp: () => Promise.resolve(true),
};

const draftDto: CohortProfilesCellDraftDto = {
  intent_id: 'i-1',
  profile_key: 'p',
  reason: 'review',
  cells: [
    { dimension: 'locale', subject: 'en', label: 'E', status: 'PLANNED' },
  ],
};

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

async function harness(authority = named) {
  const prisma = cohortProfilesPrismaDouble();
  // Found by id (the publish path); not by intent id (no replay).
  prisma.profile_cell_drafts.findUnique.mockImplementation(
    (args: { where: { id?: string } }) =>
      Promise.resolve(args.where.id ? draftRow : null),
  );
  // The write order: the key's lock, then the newest draft of that key.
  Object.assign(prisma, { $executeRaw: jest.fn() });
  prisma.profile_cell_drafts.findFirst.mockResolvedValue(draftRow);
  const service = new ProfileCellLifecycleService(
    await injectedPrisma(prisma),
    authority,
    operator,
  );
  return { prisma, service };
}

describe('FR-010 profile cell lifecycle refusals', () => {
  it('refuses everyone by default, before any read', async () => {
    const { prisma, service } = await harness(
      new DenyingCohortProfileLifecycleAuthority(),
    );
    const denied = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };
    await expect(
      service.draft(person(DRAFTER), draftDto),
    ).rejects.toMatchObject(denied);
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject(denied);
    await expect(
      service.listDrafts(person(APPROVER), {}),
    ).rejects.toMatchObject(denied);
    await expect(
      service.listPublications(person(APPROVER), {}),
    ).rejects.toMatchObject(denied);
    expect(prisma.profile_cell_drafts.findUnique).not.toHaveBeenCalled();
    expect(prisma.profile_cell_drafts.findMany).not.toHaveBeenCalled();
    expect(prisma.profile_cell_publications.findMany).not.toHaveBeenCalled();
  });

  it('refuses the drafter as publisher and writes nothing', async () => {
    const { prisma, service } = await harness();
    await expect(
      service.publish(person(DRAFTER), DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.NOT_PERMITTED' });
    expect(prisma.profile_cell_publications.create).not.toHaveBeenCalled();
  });

  it('answers not found for an unknown draft', async () => {
    const { prisma, service } = await harness();
    prisma.profile_cell_drafts.findUnique.mockResolvedValue(null);
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
  });

  it('turns a lost race into a conflict, or the winner into the replay', async () => {
    const { prisma, service } = await harness();
    prisma.$transaction.mockRejectedValue(unique());
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.CONFLICT' });
    await expect(service.draft(person(DRAFTER), draftDto)).rejects.toThrow(
      'dup',
    );
  });

  it('propagates a fault that is not a duplicate', async () => {
    const { prisma, service } = await harness();
    prisma.$transaction.mockRejectedValue(new Error('pool down'));
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).rejects.toThrow('pool down');
    await expect(service.draft(person(DRAFTER), draftDto)).rejects.toThrow(
      'pool down',
    );
  });

  it('refuses a replayed intent with another body', async () => {
    const { prisma, service } = await harness();
    prisma.profile_cell_drafts.findUnique.mockResolvedValue({
      ...draftRow,
      request_digest: 'other',
    });
    await expect(
      service.draft(person(DRAFTER), draftDto),
    ).rejects.toMatchObject({
      code: 'PROFILE.INTENT.CONFLICT',
    });
  });
});

describe('FR-010 writes and lists', () => {
  it('drafts on the latest published base with its audit fact', async () => {
    const { prisma, service } = await harness();
    prisma.profile_cell_publications.findFirst.mockResolvedValue({
      profile_version: 4,
    });
    prisma.profile_cell_drafts.create.mockResolvedValue({ id: DRAFT });
    await expect(service.draft(person(DRAFTER), draftDto)).resolves.toEqual({
      id: DRAFT,
    });
    expect(prisma.profile_cell_drafts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          base_version: 4,
          drafted_by: DRAFTER,
        }) as unknown,
      }),
    );
    expect(prisma.control_plane_audit_facts.create).toHaveBeenCalled();
  });

  it('publishes above every held version and copies the stored cells', async () => {
    const { prisma, service } = await harness();
    prisma.profile_cells.findFirst.mockResolvedValue({ profile_version: 2 });
    prisma.release_manifests.findFirst.mockResolvedValue({
      profile_version: 6,
    });
    prisma.profile_cell_publications.create.mockResolvedValue({ id: 'pub' });
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).resolves.toEqual({ id: 'pub' });
    expect(prisma.profile_cells.createMany).toHaveBeenCalledWith({
      data: [
        {
          profile_key: 'p',
          profile_version: 7,
          dimension: 'locale',
          subject: 'en',
          label: 'English',
          status: 'PLANNED',
          evidence_ref: null,
          owner: null,
        },
      ],
    });
  });

  it('publishes nothing from a draft that is missing a cell row', async () => {
    const { prisma, service } = await harness();
    prisma.profile_cell_drafts.findUnique.mockImplementation(
      (args: { where: { id?: string } }) =>
        Promise.resolve(args.where.id ? { ...draftRow, cell_count: 2 } : null),
    );
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.CONFLICT' });
    expect(prisma.profile_cells.createMany).not.toHaveBeenCalled();
  });

  it('refuses a stale base and a backdated publication', async () => {
    const { prisma, service } = await harness();
    await expect(
      service.publish(person(APPROVER), DRAFT, {
        intent_id: 'i',
        effective_from: '2001-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    prisma.profile_cell_publications.findFirst.mockResolvedValue({
      profile_version: 1,
    });
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.CONFLICT' });
    expect(prisma.profile_cell_publications.create).not.toHaveBeenCalled();
  });

  it('pages both lists for a named drafter or approver', async () => {
    const approverOnly = {
      ...named,
      isNamedDrafter: () => Promise.resolve(false),
    };
    const { prisma, service } = await harness(approverOnly);
    const rows = [{ id: 'a' }, { id: 'b' }];
    prisma.profile_cell_drafts.findMany.mockResolvedValue(rows);
    prisma.profile_cell_publications.findMany.mockResolvedValue(rows);
    const first = { items: [{ id: 'a' }], next_cursor: 'a' };
    await expect(
      service.listDrafts(person(APPROVER), { limit: 1 }),
    ).resolves.toEqual(first);
    await expect(
      service.listPublications(person(APPROVER), { limit: 1, cursor: DRAFT }),
    ).resolves.toEqual(first);
    expect(prisma.profile_cell_publications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2, skip: 1, cursor: { id: DRAFT } }),
    );
  });

  it.each([
    [{}, 26],
    [{ limit: 1 }, 2],
    [{ limit: 5000 }, 101],
  ])('reads one row past the page on both lists (%j)', async (query, take) => {
    const { prisma, service } = await harness();
    const tables = [
      prisma.profile_cell_drafts,
      prisma.profile_cell_publications,
    ];
    for (const table of tables) table.findMany.mockResolvedValue([]);
    await service.listDrafts(person(APPROVER), query);
    await service.listPublications(person(APPROVER), query);
    for (const table of tables) {
      expect(table.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take }),
      );
    }
  });

  it('keeps an unpublished key on its pending-free latest version', async () => {
    const { prisma } = await harness();
    prisma.profile_cell_publications.findMany.mockResolvedValue([
      { profile_version: 3 },
    ]);
    const claims = new ProfileClaimsService(await injectedPrisma(prisma));
    await claims.checkClaims('a', {
      profile_key: 'p',
      blocks: [],
    });
    expect(prisma.profile_cells.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profile_key: 'p', profile_version: { notIn: [3] } },
      }),
    );
  });
});

describe('FR-010 replays and the version in force', () => {
  const stored = (operation: string, body: Record<string, unknown>) => ({
    id: 'stored',
    request_digest: requestDigest(operation, body),
  });

  it('returns the committed row of a replayed draft and publication', async () => {
    const { prisma, service } = await harness();
    prisma.profile_cell_drafts.findUnique.mockResolvedValue(
      stored('profile.cells.draft', {
        ...draftDto,
        actorId: DRAFTER,
      }),
    );
    prisma.profile_cell_publications.findUnique.mockResolvedValue(
      stored('profile.cells.publish', { draftId: DRAFT, actorId: APPROVER }),
    );
    await expect(
      service.draft(person(DRAFTER), draftDto),
    ).resolves.toMatchObject({
      id: 'stored',
    });
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).resolves.toMatchObject({ id: 'stored' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns the winner of a lost race', async () => {
    const { prisma, service } = await harness();
    prisma.$transaction.mockRejectedValue(unique());
    const draftLookup =
      prisma.profile_cell_drafts.findUnique.getMockImplementation()!;
    let lookups = 0;
    const winner = (operation: string, body: Record<string, unknown>) => () =>
      Promise.resolve(++lookups % 2 ? null : stored(operation, body));
    prisma.profile_cell_drafts.findUnique.mockImplementation(
      winner('profile.cells.draft', {
        ...draftDto,
        actorId: DRAFTER,
      }),
    );
    await expect(
      service.draft(person(DRAFTER), draftDto),
    ).resolves.toMatchObject({
      id: 'stored',
    });
    prisma.profile_cell_drafts.findUnique.mockImplementation(draftLookup);
    prisma.profile_cell_publications.findUnique.mockImplementation(
      winner('profile.cells.publish', { draftId: DRAFT, actorId: APPROVER }),
    );
    await expect(
      service.publish(person(APPROVER), DRAFT, { intent_id: 'i' }),
    ).resolves.toMatchObject({ id: 'stored' });
  });

  it('reads the cells of the publication in force', async () => {
    const { prisma } = await harness();
    prisma.profile_cell_publications.findFirst.mockResolvedValue({
      profile_version: 2,
    });
    const claims = new ProfileClaimsService(await injectedPrisma(prisma));
    await claims.checkClaims('a', {
      profile_key: 'p',
      blocks: [],
    });
    expect(prisma.profile_cells.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profile_key: 'p', profile_version: 2 },
      }),
    );
  });
});

describe('FR-010 readers', () => {
  const claims = async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_members.findFirst.mockResolvedValue({ cohort_key: 'c' });
    prisma.release_manifests.findFirst.mockResolvedValue({
      profile_key: 'p',
      profile_version: 3,
    });
    const reader = new ProfileClaimsService(await injectedPrisma(prisma));
    return { prisma, reader };
  };

  it('shows no cell of a pinned version that is not yet in force', async () => {
    const { prisma, reader } = await claims();
    prisma.profile_cell_publications.findFirst.mockResolvedValue({ id: 'x' });
    const view = await reader.claimsForTenant('t');
    expect(view.cells.every((c) => c.status === 'UNAVAILABLE')).toBe(true);
    expect(prisma.profile_cells.findMany).not.toHaveBeenCalled();
  });

  it('reads as before while the publication table is not applied', async () => {
    const { prisma, reader } = await claims();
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
    const { prisma, reader } = await claims();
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
    const controller = await builtController(
      ProfileCellsController,
      SupabaseGuard,
      [ProfileCellLifecycleService, service],
      // The route guard reads grants through it.
      [PrismaService, {}],
      // The write guard of the two writes.
      [COHORT_PROFILE_LIFECYCLE_AUTHORITY, named],
      [PROFILE_CELL_OPERATOR_AUTHORITY, operator],
    );
    const req = { user: { sub: APPROVER, sessionId: 's-1' } } as never;
    await controller.draft(req, draftDto);
    await controller.publish(req, { draftId: DRAFT }, { intent_id: 'i' });
    await controller.drafts(req, { limit: 5 });
    await controller.publications(req, {});
    expect(service.draft).toHaveBeenCalledWith(person(APPROVER), draftDto, req);
    expect(service.publish).toHaveBeenCalledWith(
      person(APPROVER),
      DRAFT,
      { intent_id: 'i' },
      req,
    );
    expect(service.listDrafts).toHaveBeenCalledWith(person(APPROVER), {
      limit: 5,
    });
    expect(service.listPublications).toHaveBeenCalledWith(person(APPROVER), {});
  });

  it.each(['draft', 'publish', 'drafts', 'publications'] as const)(
    'has no success path for %s in a release runtime',
    (handler) => {
      const env = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const context = new ExecutionContextHost(
          [],
          ProfileCellsController,
          ProfileCellsController.prototype[handler],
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
