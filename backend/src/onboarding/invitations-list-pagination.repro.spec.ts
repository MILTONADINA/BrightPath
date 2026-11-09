import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';

/**
 * Convergence repro (onboarding), cycle 1 invitations-management.service.ts:50
 * and cycle 2 invitations-management.service.ts:84. Clause INV-TRUTH-022 /
 * INV-TRUTH-004 (medium, general).
 *
 * list() caps user_invitations_v2 at `take: 100` and returns a bare array with
 * no continuation, meta.hasMore or meta.total. A tenant with more than 100
 * pending invitations therefore cannot tell that the list is truncated.
 */

const TENANT = 'tenant-1';
const ACTOR = 'admin-1';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Evaluates the Prisma `where` keys this query uses against fixture rows. */
function rowMatches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'AND' || key === 'OR') return true;
    if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
      const op = expected as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(row[key]);
      if ('not' in op) return row[key] !== op.not;
    }
    return row[key] === expected;
  });
}

describe('InvitationsManagementService.list pagination (repro, INV-TRUTH-022)', () => {
  let service: InvitationsManagementService;

  const userRoles: Row[] = [
    { user_id: ACTOR, tenant_id: TENANT, role: 'admin', organization_id: null },
  ];

  // 101 pending invitations; the oldest one is index 0.
  const invitations: Row[] = Array.from({ length: 101 }, (_, i) => ({
    id: `inv-${i}`,
    tenant_id: TENANT,
    organization_id: null,
    email: `teacher-${i}@example.com`,
    role: 'teacher',
    status: 'pending',
    created_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000),
  }));

  const mockPrisma = {
    user_roles: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(userRoles.filter((row) => rowMatches(row, where))),
      ),
    },
    user_invitations_v2: {
      findMany: jest.fn(({ where, take }: { where: Where; take?: number }) => {
        const rows = invitations
          .filter((row) => rowMatches(row, where))
          .sort(
            (a, b) =>
              (b.created_at as Date).getTime() -
              (a.created_at as Date).getTime(),
          );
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

  it('signals completeness (not a bare array) when a tenant has more than 100 pending invitations', async () => {
    const result = await service.list(TENANT, 'pending', ACTOR);
    // A bare array of 100 rows carries no hasMore, total or cursor, so the
    // caller reads the truncated page as the whole population.
    expect(Array.isArray(result)).toBe(false);
  });
});
