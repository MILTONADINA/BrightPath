import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';

/**
 * Regression for INV-TRUTH-022 / INV-TRUTH-004 (repro:
 * invitations-list-pagination.repro.spec.ts). list() returned a bare take:100
 * array with no completeness signal. It now returns one cursor page
 * { data, meta: { total, limit, hasMore, nextCursor } }, newest first.
 */

const TENANT = 'tenant-1';
const ACTOR = 'admin-1';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type FindArgs = {
  where: Where;
  take?: number;
  cursor?: { id: string };
  skip?: number;
};

/** Evaluates the Prisma `where` keys this query uses against fixture rows. */
function rowMatches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'AND' || key === 'OR') return true;
    if (
      expected &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      const op = expected as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(row[key]);
      if ('not' in op) return row[key] !== op.not;
    }
    return row[key] === expected;
  });
}

/** Newest first, id as tie-breaker, as the production orderBy specifies. */
function newestFirst(rows: Row[]): Row[] {
  return [...rows].sort(
    (a, b) =>
      (b.created_at as Date).getTime() - (a.created_at as Date).getTime() ||
      String(b.id).localeCompare(String(a.id)),
  );
}

describe('InvitationsManagementService.list cursor pagination (INV-TRUTH-022)', () => {
  let service: InvitationsManagementService;

  const userRoles: Row[] = [
    { user_id: ACTOR, tenant_id: TENANT, role: 'admin', organization_id: null },
  ];

  // 101 pending invitations; inv-100 is the newest.
  const invitations: Row[] = Array.from({ length: 101 }, (_, i) => ({
    id: `inv-${i}`,
    tenant_id: TENANT,
    organization_id: null,
    email: `teacher-${i}@example.com`,
    role: 'teacher',
    status: 'pending',
    created_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000),
  }));

  // US-52.1 / FR-002: the page and the cohort count share one snapshot.
  const mockPrisma: any = {
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(0) }]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(mockPrisma)),
    user_roles: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(userRoles.filter((row) => rowMatches(row, where))),
      ),
    },
    user_invitations_v2: {
      findMany: jest.fn(({ where, take, cursor, skip }: FindArgs) => {
        let rows = newestFirst(
          invitations.filter((row) => rowMatches(row, where)),
        );
        if (cursor) {
          const at = rows.findIndex((row) => row.id === cursor.id);
          rows = at < 0 ? [] : rows.slice(at + (skip ?? 0));
        }
        return Promise.resolve(take === undefined ? rows : rows.slice(0, take));
      }),
      count: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          invitations.filter((row) => rowMatches(row, where)).length,
        ),
      ),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvitationsManagementService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmailService, useValue: { sendEmail: jest.fn() } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();
    service = module.get(InvitationsManagementService);
  });

  afterEach(() => jest.clearAllMocks());

  it('US-52.1 FR-002 signals completeness (not a bare array) with page_count and cohort_total when a tenant has more than 100 pending invitations', async () => {
    const result = await service.list(TENANT, 'pending', ACTOR);
    expect(Array.isArray(result)).toBe(false);
    expect(result.meta).toEqual({
      total: 101,
      cohort_total: 101,
      page_count: 25,
      limit: 25,
      hasMore: true,
      nextCursor: 'inv-76',
      completeness: 'SNAPSHOT',
      as_of: expect.any(String),
      scope_digest: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    expect(result.data).toHaveLength(25);
    // Newest first: the page starts with the most recent row.
    expect(result.data[0].id).toBe('inv-100');
  });

  it('pages to exhaustion with the cursor and drops no row at the page boundary', async () => {
    const first = await service.list(TENANT, 'pending', ACTOR, { limit: 100 });
    expect(first.meta.hasMore).toBe(true);
    expect(first.meta.nextCursor).toBe('inv-1');

    const second = await service.list(TENANT, 'pending', ACTOR, {
      limit: 100,
      cursor: first.meta.nextCursor ?? undefined,
    });
    expect(second.data.map((row) => row.id)).toEqual(['inv-0']);
    expect(second.meta.hasMore).toBe(false);

    const seen = [...first.data, ...second.data].map((row) => row.id);
    expect(new Set(seen).size).toBe(101);
  });

  it('clamps an oversized page request to 100 rows', async () => {
    const result = await service.list(TENANT, 'pending', ACTOR, { limit: 500 });
    expect(result.meta.limit).toBe(100);
    expect(result.data).toHaveLength(100);
  });
});
