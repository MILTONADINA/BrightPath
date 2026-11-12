import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  findStudentActiveParticipations,
  updateScopedParticipation,
} from './activities-participation.helpers';
import { ActivitiesListsService } from './activities-lists.service';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  DenyAllActivityCapabilityGrants,
} from './activities-capability-grants.port';
import { ENABLED_ACTIVITY_OPERATIONS } from './activities-operations';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LeafScope } from './activities-facts.port';
import {
  ACTOR,
  OTHER_LEAF,
  OTHER_TENANT,
  SCOPE,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

/**
 * Behaviour of GET /activities/events, /participations and /results (feature 03
 * API Requirements). Two tenants and two sibling leaves share one in-memory
 * store; every query must come back carrying only the caller's own rows.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ACTIVITY_A = uuid(9001);
const ACTIVITY_SIBLING = uuid(9002);

function cmp(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : (a as string | number);
  const y = b instanceof Date ? b.getTime() : (b as string | number);
  return x < y ? -1 : x > y ? 1 : 0;
}

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; lt?: unknown };
      if (c.in) return c.in.includes(row[key]);
      if (c.lt !== undefined) return cmp(row[key], c.lt) < 0;
      return false;
    }
    return cmp(row[key], cond) === 0;
  });
}

function table(rows: Row[]) {
  return (args: {
    where?: Where;
    take?: number;
    orderBy?: Record<string, 'asc' | 'desc'>[];
    select?: Record<string, boolean>;
  }) => {
    let out = rows.filter((r) => matches(r, args.where));
    if (args.orderBy) {
      out = [...out].sort((a, b) => {
        for (const o of args.orderBy ?? []) {
          const [k, dir] = Object.entries(o)[0];
          const c = cmp(a[k], b[k]);
          if (c !== 0) return dir === 'desc' ? -c : c;
        }
        return 0;
      });
    }
    if (args.take !== undefined) out = out.slice(0, args.take);
    if (args.select) {
      const keys = Object.keys(args.select);
      out = out.map((r) => Object.fromEntries(keys.map((k) => [k, r[k]])));
    }
    return Promise.resolve(out);
  };
}

const at = (minute: number) => new Date(Date.UTC(2026, 10, 10, 8, minute));
const scoped = (s: LeafScope) => ({
  tenant_id: s.tenantId,
  organization_id: s.organizationId,
});

function seed() {
  const events: Row[] = [];
  const eventVersions: Row[] = [];
  const participations: Row[] = [];
  const results: Row[] = [];
  const resultVersions: Row[] = [];
  const recognitions: Row[] = [];
  let n = 0;
  for (const s of [SCOPE, OTHER_LEAF, OTHER_TENANT]) {
    const activity = s === SCOPE ? ACTIVITY_A : ACTIVITY_SIBLING;
    for (let i = 0; i < 3; i += 1) {
      n += 1;
      const eventId = uuid(n);
      events.push({
        id: eventId,
        ...scoped(s),
        activity_id: activity,
        current_version: 2,
        status: 'scheduled',
        created_at: at(n),
      });
      for (const version of [1, 2]) {
        eventVersions.push({
          event_id: eventId,
          ...scoped(s),
          version,
          starts_at: at(version),
          ends_at: at(version + 30),
          location: `Hall ${version}`,
        });
      }
      const pid = uuid(100 + n);
      participations.push({
        id: pid,
        ...scoped(s),
        activity_id: activity,
        learner_id: uuid(200 + n),
        period_id: 'term-1',
        status: 'enrolled',
        consent_ref: uuid(300 + n),
        custody_ref: uuid(400 + n),
        effective_from: at(n),
        effective_to: null,
        created_at: at(n),
      });
      const rid = uuid(500 + n);
      results.push({
        id: rid,
        ...scoped(s),
        participation_id: pid,
        created_at: at(n),
      });
      resultVersions.push({
        result_id: rid,
        ...scoped(s),
        version: 1,
        value: 'Round 2',
        source_ref: 'sheet-1',
        reason: null,
      });
      resultVersions.push({
        result_id: rid,
        ...scoped(s),
        version: 2,
        value: 'Round 3',
        source_ref: 'sheet-2',
        reason: 'Recount by coach',
      });
      if (i === 0)
        recognitions.push({ result_id: rid, ...scoped(s), state: 'PUBLISHED' });
      if (i === 1)
        recognitions.push({ result_id: rid, ...scoped(s), state: 'WITHDRAWN' });
    }
  }
  return {
    events,
    eventVersions,
    participations,
    results,
    resultVersions,
    recognitions,
  };
}

async function build() {
  const data = seed();
  const prisma = mockPrisma() as ReturnType<typeof mockPrisma> & {
    activity_result_versions: { groupBy: jest.Mock };
  };
  prisma.activity_events.findMany.mockImplementation(table(data.events));
  prisma.activity_event_versions.findMany.mockImplementation(
    table(data.eventVersions),
  );
  prisma.activity_participation_records.findMany.mockImplementation(
    table(data.participations),
  );
  prisma.activity_results.findMany.mockImplementation(table(data.results));
  prisma.activity_result_versions.findMany.mockImplementation(
    table(data.resultVersions),
  );
  prisma.activity_recognitions.findMany.mockImplementation(
    table(data.recognitions),
  );
  prisma.activity_result_versions.groupBy = jest.fn(
    async (args: { where: Where }) => {
      const rows = data.resultVersions.filter((r) => matches(r, args.where));
      const max = new Map<string, number>();
      for (const r of rows) {
        const id = r.result_id as string;
        max.set(id, Math.max(max.get(id) ?? 0, r.version as number));
      }
      return [...max].map(([result_id, version]) => ({
        result_id,
        _max: { version },
      }));
    },
  );
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ActivitiesListsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { lists: module.get(ActivitiesListsService), prisma, data };
}

function expectEveryQueryScoped(
  prisma: ReturnType<typeof mockPrisma>,
  scope: LeafScope,
) {
  const delegates = [
    prisma.activity_events.findMany,
    prisma.activity_event_versions.findMany,
    prisma.activity_participation_records.findMany,
    prisma.activity_results.findMany,
    prisma.activity_result_versions.findMany,
    prisma.activity_recognitions.findMany,
  ];
  for (const fn of delegates) {
    for (const [args] of fn.mock.calls as [{ where: Where }][]) {
      expect(args.where).toMatchObject(scoped(scope));
    }
  }
}

describe('FR-003 / FR-008 GET /activities/events', () => {
  it('returns only the caller tenant + leaf events with their current version', async () => {
    const { lists, prisma } = await build();
    const page = await lists.listEvents(SCOPE, {});
    expect(page.data).toHaveLength(3);
    expect(page.data.every((e) => e.activity_id === ACTIVITY_A)).toBe(true);
    expect(page.data.every((e) => e.location === 'Hall 2')).toBe(true);
    expect(page.has_more).toBe(false);
    expect(page.next_cursor).toBeNull();
    expectEveryQueryScoped(prisma, SCOPE);
  });

  it('a sibling leaf and another tenant see disjoint rows; a foreign activity_id filter yields an empty page', async () => {
    const { lists } = await build();
    const mine = await lists.listEvents(SCOPE, {});
    const sibling = await lists.listEvents(OTHER_LEAF, {});
    const other = await lists.listEvents(OTHER_TENANT, {});
    const ids = new Set(mine.data.map((e) => e.id));
    expect(sibling.data.some((e) => ids.has(e.id))).toBe(false);
    expect(other.data.some((e) => ids.has(e.id))).toBe(false);
    const foreign = await lists.listEvents(SCOPE, {
      activity_id: ACTIVITY_SIBLING,
    });
    expect(foreign).toEqual({ data: [], has_more: false, next_cursor: null });
  });

  it('pages with a keyset cursor and never repeats a row', async () => {
    const { lists } = await build();
    const first = await lists.listEvents(SCOPE, { limit: 2 });
    expect(first.data).toHaveLength(2);
    expect(first.has_more).toBe(true);
    const second = await lists.listEvents(SCOPE, {
      limit: 2,
      cursor: first.next_cursor ?? undefined,
    });
    expect(second.data).toHaveLength(1);
    expect(second.has_more).toBe(false);
    expect(first.data.map((e) => e.id)).not.toContain(second.data[0].id);
  });
});

describe('FR-008 list paging bounds and cursor integrity', () => {
  it('clamps a limit above 100 to 100 (probe row 101) and defaults to 25', async () => {
    const { lists, prisma } = await build();
    await lists.listParticipations(SCOPE, { limit: 5000 });
    await lists.listParticipations(SCOPE, {});
    const takes = (
      prisma.activity_participation_records.findMany.mock.calls as [
        { take: number },
      ][]
    ).map(([a]) => a.take);
    expect(takes).toEqual([101, 26]);
  });

  it.each([
    ['not base64url json', 'not-a-cursor'],
    [
      'tampered payload',
      Buffer.from(JSON.stringify({ v: 1, t: 'x', i: 'y', d: 'z' })).toString(
        'base64url',
      ),
    ],
  ])(
    'answers 400 VALIDATION.FIELD_INVALID for a %s cursor',
    async (_label, cursor) => {
      const { lists } = await build();
      await expect(lists.listEvents(SCOPE, { cursor })).rejects.toMatchObject({
        code: ErrorCode.VALIDATION_FIELD_INVALID,
      });
    },
  );

  it('refuses a cursor minted for another leaf, another list or another filter', async () => {
    const { lists } = await build();
    const page = await lists.listEvents(SCOPE, { limit: 1 });
    const cursor = page.next_cursor ?? undefined;
    expect(cursor).toBeDefined();
    await expect(
      lists.listEvents(OTHER_LEAF, { cursor }),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      lists.listParticipations(SCOPE, { cursor }),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      lists.listEvents(SCOPE, { cursor, activity_id: ACTIVITY_A }),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('FR-001 / FR-008 GET /activities/participations', () => {
  it('returns status facts only: no learner name, consent or custody reference', async () => {
    const { lists, prisma } = await build();
    const page = await lists.listParticipations(SCOPE, {
      activity_id: ACTIVITY_A,
    });
    expect(page.data).toHaveLength(3);
    for (const row of page.data) {
      expect(Object.keys(row).sort()).toEqual(
        [
          'activity_id',
          'created_at',
          'effective_from',
          'effective_to',
          'id',
          'learner_id',
          'period_id',
          'status',
        ].sort(),
      );
      expect(row.effective_from).toBeInstanceOf(Date);
    }
    expectEveryQueryScoped(prisma, SCOPE);
  });

  it('another tenant sees none of the caller rows', async () => {
    const { lists } = await build();
    const page = await lists.listParticipations(OTHER_TENANT, {
      activity_id: ACTIVITY_A,
    });
    expect(page.data).toEqual([]);
  });
});

describe('FR-004 / FR-001 GET /activities/results', () => {
  it('returns the current version, published only for a PUBLISHED recognition, and no rank/merit/conduct field', async () => {
    const { lists, prisma } = await build();
    const page = await lists.listResults(SCOPE, {});
    expect(page.data).toHaveLength(3);
    expect(
      page.data.every((r) => r.version === 2 && r.value === 'Round 3'),
    ).toBe(true);
    expect(page.data.filter((r) => r.published)).toHaveLength(1);
    for (const row of page.data) {
      for (const banned of ['rank', 'merit', 'conduct', 'reason']) {
        expect(row).not.toHaveProperty(banned);
      }
    }
    expectEveryQueryScoped(prisma, SCOPE);
  });

  it('a participation_id from a sibling leaf yields an empty page, not its results', async () => {
    const { lists, data } = await build();
    const siblingParticipation = data.participations.find(
      (p) => p.organization_id === OTHER_LEAF.organizationId,
    );
    const page = await lists.listResults(SCOPE, {
      participation_id: siblingParticipation?.id as string,
    });
    expect(page).toEqual({ data: [], has_more: false, next_cursor: null });
  });
});

describe('FR-008 list read capabilities are deny-by-default (OWNER-GRANT-001)', () => {
  it('the release profile admits none of the list operations', () => {
    for (const op of [
      'ACTIVITY_EVENT_LIST',
      'ACTIVITY_PARTICIPATION_LIST',
      'ACTIVITY_RESULT_LIST',
    ] as const) {
      expect(ENABLED_ACTIVITY_OPERATIONS.has(op)).toBe(false);
    }
  });

  it('no grant answers 403 ACTIVITY.CAPABILITY.NOT_GRANTED before any domain read', async () => {
    const module = await Test.createTestingModule({
      providers: [
        ActivitiesLeafScopeService,
        DenyAllActivityCapabilityGrants,
        {
          provide: ACTIVITY_CAPABILITY_GRANTS,
          useExisting: DenyAllActivityCapabilityGrants,
        },
      ],
    }).compile();
    await expect(
      module
        .get(ActivitiesLeafScopeService)
        .resolve(SCOPE.tenantId, ACTOR, 'ACTIVITY_RESULT_LIST'),
    ).rejects.toMatchObject({
      code: ErrorCode.ACTIVITY_CAPABILITY_NOT_GRANTED,
    });
  });
});

describe('FR-008 legacy activity_participation leaf scope (fail closed on NULL organization_id)', () => {
  const leaf = {
    tenantId: SCOPE.tenantId,
    organizationId: SCOPE.organizationId,
  };

  function legacyPrisma(count: number) {
    return {
      activity_participation: {
        updateMany: jest.fn().mockResolvedValue({ count }),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'p-1' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: { findFirst: jest.fn() },
    };
  }

  it('a legacy update predicates tenant, leaf and activity and strips client scope columns', async () => {
    const prisma = legacyPrisma(1);
    await updateScopedParticipation(
      prisma as unknown as PrismaService,
      'p-1',
      ACTIVITY_A,
      leaf,
      {
        status: 'inactive',
        organization_id: OTHER_LEAF.organizationId,
        tenant_id: OTHER_TENANT.tenantId,
      },
    );
    const [args] = prisma.activity_participation.updateMany.mock.calls[0] as [
      { where: Where; data: Row },
    ][];
    expect(args.where).toEqual({
      id: 'p-1',
      activity_id: ACTIVITY_A,
      ...scoped(SCOPE),
    });
    expect(args.data).not.toHaveProperty('organization_id');
    expect(args.data).not.toHaveProperty('tenant_id');
  });

  it('a row that does not match the leaf (including a NULL organization_id row) is 404, never written', async () => {
    const prisma = legacyPrisma(0);
    await expect(
      updateScopedParticipation(
        prisma as unknown as PrismaService,
        'p-null',
        ACTIVITY_A,
        leaf,
        { status: 'inactive' },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.activity_participation.findFirstOrThrow,
    ).not.toHaveBeenCalled();
  });

  it('a learner read is predicated on the learner leaf; a learner without a leaf is 404', async () => {
    const prisma = legacyPrisma(0);
    prisma.students.findFirst.mockResolvedValueOnce({
      organization_id: SCOPE.organizationId,
    });
    await findStudentActiveParticipations(
      prisma as unknown as PrismaService,
      SCOPE.tenantId,
      'learner-1',
    );
    const [args] = prisma.activity_participation.findMany.mock.calls[0] as [
      { where: Where; take: number },
    ][];
    expect(args.where).toMatchObject({
      ...scoped(SCOPE),
      student_id: 'learner-1',
    });
    expect(args.take).toBe(100);
    prisma.students.findFirst.mockResolvedValueOnce({ organization_id: null });
    await expect(
      findStudentActiveParticipations(
        prisma as unknown as PrismaService,
        SCOPE.tenantId,
        'learner-2',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
