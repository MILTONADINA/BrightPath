import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import {
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../common/errors';
import {
  UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import {
  ALUMNI_JOB_QUEUE_MAX_LIMIT,
  listModerationQueue,
  listPostingReports,
  reporterRef,
} from './alumni-job-moderation-queue.helper';
import { AlumniJobModerationQueueQueryDto } from './dto/alumni-job-moderation-queue.dto';
import { AlumniJobModerationController } from './alumni-job-moderation.controller';
import { AlumniJobsCommunityController } from './alumni-jobs-community.controller';
import { AlumniModule } from './alumni.module';

const T = '00000000-0000-4000-8000-000000000001';
const T2 = '00000000-0000-4000-8000-000000000002';
const ORG = '00000000-0000-4000-8000-0000000000a1';
const OTHER_ORG = '00000000-0000-4000-8000-0000000000a2';
const POSTER = '00000000-0000-4000-8000-0000000000b1';
const MOD = '00000000-0000-4000-8000-0000000000b2';
const REPORTER = '00000000-0000-4000-8000-0000000000b3';
const POSTING = '00000000-0000-4000-8000-0000000000e1';
const VALIDATION = '00000000-0000-4000-8000-0000000000f1';

function posting(overrides: Record<string, unknown> = {}) {
  return {
    id: POSTING,
    organization_id: ORG,
    poster_user_id: POSTER,
    poster_verified: true,
    title: 'Graduate engineer',
    company: 'Example Ltd',
    description: 'A role',
    destination_validation_id: VALIDATION,
    destination_result: 'VALID',
    audience_graduation_years: [2018],
    audience_programme_ids: ['p1', 'p2'],
    expires_at: new Date('2026-12-31T00:00:00Z'),
    moderation_state: 'PENDING',
    version: 3,
    ...overrides,
  };
}

function setup(ports: Partial<AlumniJobsCommunityPorts> = {}) {
  const prisma = {
    alumni_job_postings: {
      findMany: jest.fn().mockResolvedValue([posting()]),
      findFirst: jest.fn().mockResolvedValue({ id: POSTING }),
    },
    alumni_job_destination_validations: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          {
            id: VALIDATION,
            host: 'jobs.example.org',
            scheme: 'https',
            reason: null,
            validated_at: new Date('2026-11-01T00:00:00Z'),
          },
        ]),
    },
    alumni_job_moderation_decisions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    alumni_job_reports: {
      groupBy: jest
        .fn()
        .mockResolvedValue([{ posting_id: POSTING, _count: { _all: 2 } }]),
      findMany: jest
        .fn()
        .mockResolvedValue([
          {
            id: 'r1',
            posting_id: POSTING,
            reporter_user_id: REPORTER,
            reason: 'Looks like phishing',
            created_at: new Date('2026-11-05T00:00:00Z'),
          },
        ]),
    },
  };
  const allPorts: AlumniJobsCommunityPorts = {
    ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
    flagEnabled: async () => true,
    hasCapability: async () => true,
    ...ports,
  };
  const deps = {
    prisma,
    audit: { logAwait: jest.fn() },
    ports: allPorts,
  } as unknown as AlumniJcDeps;
  return { prisma, deps };
}

const actor = { tenantId: T, userId: MOD };
const allWheres = (prisma: ReturnType<typeof setup>['prisma']) =>
  [
    ...prisma.alumni_job_postings.findMany.mock.calls,
    ...prisma.alumni_job_postings.findFirst.mock.calls,
    ...prisma.alumni_job_destination_validations.findMany.mock.calls,
    ...prisma.alumni_job_moderation_decisions.findMany.mock.calls,
    ...prisma.alumni_job_reports.groupBy.mock.calls,
    ...prisma.alumni_job_reports.findMany.mock.calls,
  ].map((c) => (c[0] as { where: Record<string, unknown> }).where);

describe('FR-001 moderation queue', () => {
  it('FR-001 moderation queue: no flag answers RELEASE_OPERATION_DISABLED before any read', async () => {
    const { prisma, deps } = setup({ flagEnabled: async () => false });
    await expect(
      listModerationQueue(deps, actor, { organization_id: ORG }),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(prisma.alumni_job_postings.findMany).not.toHaveBeenCalled();
  });

  it('FR-001 moderation queue: unconfigured grants deny alumni.job.moderate before any read', async () => {
    const hasCapability = jest.fn(async () => false);
    const { prisma, deps } = setup({ hasCapability });
    await expect(
      listModerationQueue(deps, actor, { organization_id: ORG }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_CAPABILITY_DENIED,
    });
    expect(hasCapability).toHaveBeenCalledWith(
      T,
      MOD,
      ORG,
      'alumni.job.moderate',
    );
    expect(prisma.alumni_job_postings.findMany).not.toHaveBeenCalled();
  });

  it('FR-001 moderation queue: the default unconfigured ports deny', async () => {
    const { deps } = setup({
      flagEnabled: UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS.flagEnabled,
    });
    await expect(
      listModerationQueue(deps, actor, { organization_id: ORG }),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
  });

  it('FR-001 moderation queue: every query predicates tenant and leaf school', async () => {
    const { prisma, deps } = setup();
    await listModerationQueue(deps, actor, { organization_id: ORG });
    for (const where of allWheres(prisma)) {
      expect(where).toMatchObject({ tenant_id: T, organization_id: ORG });
    }
    expect(
      prisma.alumni_job_postings.findMany.mock.calls[0][0].where
        .moderation_state,
    ).toBe('PENDING');
  });

  it('FR-001 moderation queue: the page is capped at 100 and the DTO refuses 101', async () => {
    const { prisma, deps } = setup();
    await listModerationQueue(deps, actor, {
      organization_id: ORG,
      limit: 1000,
    });
    expect(prisma.alumni_job_postings.findMany.mock.calls[0][0].take).toBe(
      ALUMNI_JOB_QUEUE_MAX_LIMIT + 1,
    );
    const dto = plainToInstance(AlumniJobModerationQueueQueryDto, {
      organization_id: ORG,
      limit: '101',
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('FR-001 moderation queue: items show verification, destination, audience, decision and reports, never CV or poster id', async () => {
    const { prisma, deps } = setup();
    prisma.alumni_job_moderation_decisions.findMany.mockResolvedValue([
      {
        posting_id: POSTING,
        decision: 'REJECTED',
        reason: 'Unclear employer',
        posting_version: 2,
        created_at: new Date('2026-11-02T00:00:00Z'),
      },
    ]);
    const page = await listModerationQueue(deps, actor, {
      organization_id: ORG,
    });
    const item = page.items[0];
    expect(item).toMatchObject({
      poster_verified: true,
      is_own_posting: false,
      destination: {
        result: 'VALID',
        host: 'jobs.example.org',
        scheme: 'https',
      },
      audience: { graduation_years: [2018], programme_count: 2 },
      version: 3,
      latest_decision: { decision: 'REJECTED', reason: 'Unclear employer' },
      report_count: 2,
    });
    const keys = JSON.stringify(item);
    for (const forbidden of [
      'cv',
      'application_status',
      'poster_user_id',
      'destination_url',
    ]) {
      expect(keys).not.toContain(`"${forbidden}"`);
    }
  });

  it('FR-001 moderation queue: the static path registers before the :id controller', () => {
    const controllers = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      AlumniModule,
    ) as unknown[];
    expect(controllers.indexOf(AlumniJobModerationController)).toBeLessThan(
      controllers.indexOf(AlumniJobsCommunityController),
    );
    const handler = AlumniJobModerationController.prototype.queue;
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      'moderation-queue',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
  });
});

describe('US-47.1 moderation queue', () => {
  it('US-47.1 moderation queue: reports need the flag and alumni.job.moderate', async () => {
    const off = setup({ flagEnabled: async () => false });
    await expect(
      listPostingReports(off.deps, actor, POSTING, { organization_id: ORG }),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    const denied = setup({ hasCapability: async () => false });
    await expect(
      listPostingReports(denied.deps, actor, POSTING, { organization_id: ORG }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_CAPABILITY_DENIED,
    });
    expect(denied.prisma.alumni_job_postings.findFirst).not.toHaveBeenCalled();
  });

  it('US-47.1 moderation queue: a cross-tenant or cross-leaf posting id answers 404', async () => {
    const { prisma, deps } = setup();
    prisma.alumni_job_postings.findFirst.mockResolvedValue(null);
    await expect(
      listPostingReports(deps, { tenantId: T2, userId: MOD }, POSTING, {
        organization_id: OTHER_ORG,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_JOB_NOT_FOUND });
    expect(
      prisma.alumni_job_postings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: POSTING,
      tenant_id: T2,
      organization_id: OTHER_ORG,
    });
    expect(prisma.alumni_job_reports.findMany).not.toHaveBeenCalled();
  });

  it('US-47.1 moderation queue: reports predicate tenant and leaf, cap the page and minimise the reporter', async () => {
    const { prisma, deps } = setup();
    const page = await listPostingReports(deps, actor, POSTING, {
      organization_id: ORG,
      limit: 500,
    });
    for (const where of allWheres(prisma)) {
      expect(where).toMatchObject({ tenant_id: T, organization_id: ORG });
    }
    expect(prisma.alumni_job_reports.findMany.mock.calls[0][0].take).toBe(
      ALUMNI_JOB_QUEUE_MAX_LIMIT + 1,
    );
    expect(page.items[0].reporter_ref).toBe(reporterRef(POSTING, REPORTER));
    expect(JSON.stringify(page)).not.toContain(REPORTER);
  });

  it('US-47.1 moderation queue: a moderator sees their own posting flagged so self-moderation is not offered', async () => {
    const { prisma, deps } = setup();
    prisma.alumni_job_postings.findMany.mockResolvedValue([
      posting({ poster_user_id: MOD }),
    ]);
    const page = await listModerationQueue(deps, actor, {
      organization_id: ORG,
    });
    expect(page.items[0].is_own_posting).toBe(true);
  });

  it('US-47.1 moderation queue: an empty page skips the joined reads', async () => {
    const { prisma, deps } = setup();
    prisma.alumni_job_postings.findMany.mockResolvedValue([]);
    await expect(
      listModerationQueue(deps, actor, { organization_id: ORG }),
    ).resolves.toEqual({
      items: [],
      next_cursor: null,
    });
    expect(prisma.alumni_job_reports.groupBy).not.toHaveBeenCalled();
  });
});
