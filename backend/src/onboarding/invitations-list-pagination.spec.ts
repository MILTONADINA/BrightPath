import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { LIST_CURSOR_PATTERN } from '../common/bound-list-cursor.helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { g42Id, g42RawPage } from '../common/g42-list-semantics.spec-helper';

/**
 * Regression for INV-TRUTH-022 / INV-TRUTH-004 (repro:
 * invitations-list-pagination.repro.spec.ts). list() returned a bare take:100
 * array with no completeness signal. It now returns one cursor page
 * { data, meta: { total, limit, hasMore, nextCursor } }, newest first
 * (created_at DESC, id DESC), with an integrity-bound opaque cursor (G4.2).
 */

const TENANT = 'tenant-1';
const ACTOR = 'admin-1';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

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

describe('InvitationsManagementService.list cursor pagination (INV-TRUTH-022)', () => {
  let service: InvitationsManagementService;
  // Cursors are MAC-protected under the LIST_CURSOR purpose key (test-only root).
  const saved = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'g42-enc-'.padEnd(43, 'x');
    resetPurposeKeysForTest();
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
    resetPurposeKeysForTest();
  });

  const userRoles: Row[] = [
    { user_id: ACTOR, tenant_id: TENANT, role: 'admin', organization_id: null },
  ];

  // 101 pending invitations; inv 100 is the newest (uuid ids, as the table has).
  const invitations: Row[] = Array.from({ length: 101 }, (_, i) => ({
    id: g42Id(i),
    tenant_id: TENANT,
    organization_id: null,
    email: `teacher-${i}@example.com`,
    role: 'teacher',
    status: 'pending',
    created_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000),
    updated_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000),
  }));

  const mockPrisma = {
    user_roles: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(userRoles.filter((row) => rowMatches(row, where))),
      ),
    },
    user_invitations_v2: {
      // Hydration by id (`id IN`); the page order comes from the keyset SQL.
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(invitations.filter((row) => rowMatches(row, where))),
      ),
      count: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          invitations.filter((row) => rowMatches(row, where)).length,
        ),
      ),
    },
    $queryRaw: g42RawPage(
      'public.user_invitations_v2',
      'id UUID, tenant_id TEXT, organization_id TEXT, status TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ',
      [
        'id',
        'tenant_id',
        'organization_id',
        'status',
        'created_at',
        'updated_at',
      ],
      invitations,
    ),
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

  it('signals completeness (not a bare array) when a tenant has more than 100 pending invitations', async () => {
    const result = await service.list(TENANT, 'pending', ACTOR);
    expect(Array.isArray(result)).toBe(false);
    expect(result.meta).toEqual({
      total: 101,
      limit: 25,
      hasMore: true,
      pagination: 'LIVE_KEYSET',
      nextCursor: expect.stringMatching(LIST_CURSOR_PATTERN),
    });
    expect(result.data).toHaveLength(25);
    // Newest first: the page starts with the most recent row (uuid 100).
    expect(result.data[0].id).toBe(g42Id(100));
  });

  it('pages to exhaustion with the cursor and drops no row at the page boundary', async () => {
    const first = await service.list(TENANT, 'pending', ACTOR, { limit: 100 });
    expect(first.meta.hasMore).toBe(true);
    expect(first.meta.nextCursor).toMatch(LIST_CURSOR_PATTERN);

    const second = await service.list(TENANT, 'pending', ACTOR, {
      limit: 100,
      cursor: first.meta.nextCursor ?? undefined,
    });
    expect(second.data.map((row) => row.id)).toEqual([g42Id(0)]);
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
