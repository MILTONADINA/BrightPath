/**
 * FR-018 (feature 89): the authoring list reads the portal needs satisfy the global
 * acceptance cells the row names: tenant + leaf-school isolation with generic not-found
 * (AC-001/002), bounded keyset pages (default 25, max 100), no slot contents, read-time
 * stale/expired exception status, and AC-011 signals (timetable_view_denied_total with
 * aggregate labels only). Written, not run (owner order 2026-11-10).
 */
import { ForbiddenException, HttpException, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionListService } from './timetable-version-list.service';
import {
  timetableExceptionStatus,
  timetableListLimit,
} from './timetable-version-list.helper';
import {
  ACTOR,
  DRAFT,
  makePrisma,
  ORG,
  POLICY,
  POLICY_ID,
  PERIOD,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

async function build() {
  const prisma = makePrisma();
  prisma.timetable_versions.findMany = jest.fn().mockResolvedValue([]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionListService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, lists: module.get(TimetableVersionListService) };
}

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
      const body = error.getResponse() as { code?: string };
      return { status: error.getStatus(), code: body.code };
    }
    throw error;
  }
  throw new Error('expected a refusal');
};

const captureSignals = () => {
  const logs: string[] = [];
  const spy = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation((message: unknown) => {
      logs.push(String(message));
    });
  return { logs, spy };
};

const versionRow = (id: string, at: string, extra = {}) => ({
  id,
  name: 'Term 1',
  period_id: PERIOD,
  version_no: 1,
  state: 'published',
  published_at: new Date(at),
  withdrawn_at: null,
  supersedes: null,
  base_version: 0,
  created_at: new Date(at),
  ...extra,
});

const exceptionRow = (id: string, extra = {}) => ({
  id,
  version_id: DRAFT,
  slot_no_a: 1,
  slot_no_b: 2,
  resource_id: '00000000-0000-4000-8000-000000000901',
  reviewer_id: ACTOR,
  reason: 'Joint lab session approved',
  offering_versions: ['00000000-0000-4000-8000-000000000a01', 7],
  policy_version_id: POLICY_ID,
  accommodation_version: 1,
  expires_at: new Date(Date.now() + 86_400_000),
  created_at: new Date('2026-09-01T10:00:00Z'),
  ...extra,
});

afterEach(() => jest.restoreAllMocks());

describe('FR-018 version list (GET /timetables/versions)', () => {
  it('FR-018 predicates tenant and leaf school, orders newest first and caps the page', async () => {
    const { prisma, lists } = await build();
    prisma.timetable_versions.findMany.mockResolvedValue([
      versionRow('v3', '2026-09-03T00:00:00Z'),
      versionRow('v2', '2026-09-02T00:00:00Z'),
      versionRow('v1', '2026-09-01T00:00:00Z'),
    ]);
    const page = await lists.list(ACTOR, TENANT, SCOPE, {
      limit: 2,
      period_id: PERIOD,
    });
    expect(page.data.map((v) => v.id)).toEqual(['v3', 'v2']);
    expect(page.meta).toEqual({ limit: 2, hasMore: true, nextCursor: 'v2' });
    const args = prisma.timetable_versions.findMany.mock.calls[0][0];
    expect(args.take).toBe(3);
    expect(args.where.AND[0]).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      period_id: PERIOD,
    });
    expect(args.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
  });

  it('FR-018 never selects slot contents and serializes nullable headers', async () => {
    const { prisma, lists } = await build();
    prisma.timetable_versions.findMany.mockResolvedValue([
      versionRow(DRAFT, '2026-09-04T00:00:00Z', {
        state: 'draft',
        version_no: null,
        published_at: null,
      }),
    ]);
    const page = await lists.list(ACTOR, TENANT, SCOPE, {});
    const select = prisma.timetable_versions.findMany.mock.calls[0][0].select;
    expect(Object.keys(select).sort()).toEqual([
      'base_version',
      'created_at',
      'id',
      'name',
      'period_id',
      'published_at',
      'state',
      'supersedes',
      'version_no',
      'withdrawn_at',
    ]);
    expect(page.data[0]).toMatchObject({
      state: 'draft',
      version_no: null,
      published_at: null,
      withdrawn_at: null,
      supersedes: null,
    });
    expect(page.meta).toEqual({ limit: 25, hasMore: false, nextCursor: null });
  });

  it('FR-018 continues after a scoped cursor row and refuses a foreign cursor generically', async () => {
    const { prisma, lists } = await build();
    const at = new Date('2026-09-02T00:00:00Z');
    prisma.timetable_versions.findFirst.mockResolvedValueOnce({
      id: VERSION,
      created_at: at,
    });
    await lists.list(ACTOR, TENANT, SCOPE, { cursor: VERSION });
    expect(prisma.timetable_versions.findFirst.mock.calls[0][0].where).toEqual(
      { tenant_id: TENANT, organization_id: ORG, id: VERSION },
    );
    expect(prisma.timetable_versions.findMany.mock.calls[0][0].where.AND[1])
      .toEqual({
        OR: [
          { created_at: { lt: at } },
          { created_at: at, id: { lt: VERSION } },
        ],
      });
    prisma.timetable_versions.findFirst.mockResolvedValueOnce(null);
    const { logs } = captureSignals();
    expect(
      await refusal(lists.list(ACTOR, TENANT, SCOPE, { cursor: DRAFT })),
    ).toEqual({ status: 404, code: 'TIMETABLE.VERSION_NOT_FOUND' });
    expect(logs.map((l) => JSON.parse(l))).toContainEqual({
      metric: 'timetable_view_denied_total',
      value: 1,
      labels: { reason: 'not_found', operation: 'versions' },
    });
  });

  it('FR-018 a school outside the capability scope is refused and counted', async () => {
    const { prisma, lists } = await build();
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: TENANT,
      organization_id: '00000000-0000-4000-8000-0000000000b9',
      school_id: null,
    });
    const { logs } = captureSignals();
    await expect(lists.list(ACTOR, TENANT, SCOPE, {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.timetable_versions.findMany).not.toHaveBeenCalled();
    expect(logs.map((l) => JSON.parse(l))).toContainEqual({
      metric: 'timetable_view_denied_total',
      value: 1,
      labels: { reason: 'school_context', operation: 'versions' },
    });
  });

  it('FR-018 page size defaults to 25 and never exceeds 100', () => {
    expect(timetableListLimit(undefined)).toBe(25);
    expect(timetableListLimit(500)).toBe(100);
    expect(timetableListLimit(0)).toBe(1);
  });
});

describe('FR-018 exception list (GET /timetables/versions/:id/exceptions)', () => {
  it('FR-018 a foreign, other-school or missing version is one generic not-found', async () => {
    const { prisma, lists } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    const { logs } = captureSignals();
    expect(
      await refusal(lists.exceptions(ACTOR, TENANT, SCOPE, VERSION, {})),
    ).toEqual({ status: 404, code: 'TIMETABLE.VERSION_NOT_FOUND' });
    expect(prisma.timetable_versions.findFirst.mock.calls[0][0].where).toEqual(
      { id: VERSION, tenant_id: TENANT, organization_id: ORG },
    );
    expect(prisma.timetable_clash_exceptions.findMany).not.toHaveBeenCalled();
    expect(logs.map((l) => JSON.parse(l))).toContainEqual({
      metric: 'timetable_view_denied_total',
      value: 1,
      labels: { reason: 'not_found', operation: 'exceptions' },
    });
  });

  it('FR-018 a published version lists the exceptions of its source draft, scoped and paged', async () => {
    const { prisma, lists } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      id: VERSION,
      source_draft_id: DRAFT,
    });
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
    prisma.timetable_clash_exceptions.findMany.mockResolvedValue([
      exceptionRow('e1'),
      exceptionRow('e2'),
    ]);
    const page = await lists.exceptions(ACTOR, TENANT, SCOPE, VERSION, {
      limit: 1,
    });
    const args = prisma.timetable_clash_exceptions.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: DRAFT,
    });
    expect(args.take).toBe(2);
    expect(page.meta).toEqual({ limit: 1, hasMore: true, nextCursor: 'e1' });
    expect(page.data[0]).toMatchObject({
      id: 'e1',
      reviewer_id: ACTOR,
      reason: 'Joint lab session approved',
      offering_versions: ['00000000-0000-4000-8000-000000000a01'],
      status: 'active',
    });
    expect(
      prisma.timetable_policy_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, organization_id: ORG });
  });

  it('FR-018 a draft lists its own exceptions after the cursor', async () => {
    const { prisma, lists } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      id: DRAFT,
      source_draft_id: null,
    });
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
    prisma.timetable_clash_exceptions.findMany.mockResolvedValue([]);
    await lists.exceptions(ACTOR, TENANT, SCOPE, DRAFT, { cursor: 'e1' });
    expect(
      prisma.timetable_clash_exceptions.findMany.mock.calls[0][0].where,
    ).toMatchObject({ version_id: DRAFT, id: { gt: 'e1' } });
  });

  it('FR-018 status is stale after a policy or accommodation change, expired after expiry', () => {
    const now = new Date('2026-10-01T00:00:00Z');
    const future = new Date('2026-12-01T00:00:00Z');
    const past = new Date('2026-09-01T00:00:00Z');
    const row = {
      policy_version_id: POLICY_ID,
      accommodation_version: 1,
      expires_at: future,
    };
    expect(timetableExceptionStatus(row, POLICY, now)).toBe('active');
    expect(
      timetableExceptionStatus({ ...row, expires_at: past }, POLICY, now),
    ).toBe('expired');
    expect(
      timetableExceptionStatus(row, { ...POLICY, id: 'newer' }, now),
    ).toBe('stale');
    expect(
      timetableExceptionStatus(
        row,
        { ...POLICY, accommodation_version: 2 },
        now,
      ),
    ).toBe('stale');
    expect(
      timetableExceptionStatus({ ...row, expires_at: past }, null, now),
    ).toBe('stale');
  });
});
