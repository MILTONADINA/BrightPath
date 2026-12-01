import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InvitationsController } from './invitations.controller';
import { InvitationsManagementService } from './invitations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { g42RawPage } from '../common/g42-list-semantics.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * Reproduction for convergence candidate c1r1 (INV-TENANCY-002).
 *
 * A PRINCIPAL whose only role row is scoped to school-a must not receive
 * pending invitations filed under school-b in the same tenant. The Prisma
 * mock below honors the real `where` clauses it is given, so any cross-school
 * row in the result comes from the service query itself, not from the fixture.
 */

const TENANT = 'tenant-1';
const ACTOR = 'principal-a';

const invitations = [
  {
    id: 'inv-school-a',
    tenant_id: TENANT,
    organization_id: 'school-a',
    email: 'a-teacher@example.com',
    role: 'teacher',
    status: 'pending',
    created_at: new Date('2026-11-02T00:00:00Z'),
    updated_at: new Date('2026-11-02T00:00:00Z'),
  },
  {
    id: 'inv-school-b',
    tenant_id: TENANT,
    organization_id: 'school-b',
    email: 'b-teacher@example.com',
    role: 'teacher',
    status: 'pending',
    created_at: new Date('2026-11-03T00:00:00Z'),
    updated_at: new Date('2026-11-03T00:00:00Z'),
  },
];

const userRoles = [
  {
    user_id: ACTOR,
    tenant_id: TENANT,
    role: 'principal',
    organization_id: 'school-a',
  },
];

type Where = Record<string, unknown>;

function matches(row: Record<string, unknown>, where: Where): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in (value as object)) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    if (value && typeof value === 'object' && 'not' in (value as object)) {
      return row[key] !== (value as { not: unknown }).not;
    }
    if (key === 'AND' || key === 'OR') return true;
    return row[key] === value;
  });
}

describe('InvitationsController.list school scope (c1r1 repro)', () => {
  let controller: InvitationsController;

  const mockPrisma = {
    user_invitations_v2: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(invitations.filter((row) => matches(row, where))),
      ),
      count: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          invitations.filter((row) => matches(row, where)).length,
        ),
      ),
    },
    user_roles: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          userRoles
            .filter((row) => matches(row, where))
            .map((row) => ({
              role: row.role,
              organization_id: row.organization_id,
            })),
        ),
      ),
    },
    organizations: { findFirst: jest.fn() },
    $queryRaw: g42RawPage(
      'public.user_invitations_v2',
      'id TEXT, tenant_id TEXT, organization_id TEXT, status TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ',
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
      controllers: [InvitationsController],
      providers: [
        InvitationsManagementService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EmailService, useValue: { sendEmail: jest.fn() } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InvitationsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns only school-a invitations to a school-a principal', async () => {
    const req = { user: { tenant_id: TENANT, sub: ACTOR } } as never;
    const page = await controller.list(req, {});
    expect(page.data.map((row) => row.id)).toEqual(['inv-school-a']);
  });
});
