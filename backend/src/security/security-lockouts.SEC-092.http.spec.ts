import {
  ExecutionContext,
  INestApplication,
  Logger,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';
import {
  deniedByDefaultSecurityAuditCapabilities,
  SECURITY_AUDIT_CAPABILITY_SOURCE,
} from '../common/capabilities/security-audit.capabilities';
import { asPrisma } from '../common/testing/in-memory-where';
import { MemoryThrottlerStorage } from '../common/session-custody/login-chain.spec-helper';
import { recordLockoutEvent } from '../common/session-custody/budget-lockout-event.helper';
import { SecurityLockoutsController } from './security-lockouts.controller';
import { SecurityLockoutsService } from './security-lockouts.service';

type Fact = {
  id: string;
  action: string;
  resource_type: string;
  created_at: Date;
  details: Record<string, string | number | null>;
};
type ReadArgs = {
  where?: {
    action?: string;
    resource_type?: string;
    details?: { path?: string[]; equals?: unknown };
  };
  skip?: number;
  take?: number;
};
const principals = {
  security: { tenant: 'tenant-a', role: 'security', school: null },
  foreign: { tenant: 'tenant-b', role: 'security', school: null },
  local: { tenant: 'tenant-a', role: 'security', school: 'school-a' },
  teacher: { tenant: 'tenant-a', role: 'teacher', school: null },
  owner: { tenant: 'tenant-a', role: 'owner', school: null },
  mixed: { tenant: 'tenant-a', role: 'security', school: 'school-a' },
};
const facts: Fact[] = [];
const reads = requestSnapshotReads({ tenantId: 'tenant-a' });
const db = {
  ...reads,
  profiles: {
    ...reads.profiles,
    findMany: jest.fn(async () => [{ tenant_id: 'tenant-a' }]),
  },
  control_plane_audit_facts: {
    findMany: jest.fn(async ({ where, skip = 0, take }: ReadArgs) => {
      // Evaluate the submitted JSON path predicate, not a hard-coded tenant.
      const matched = facts.filter(
        (row) =>
          (!where?.action || row.action === where.action) &&
          (!where?.resource_type ||
            row.resource_type === where.resource_type) &&
          (!where?.details ||
            row.details[where.details.path?.[0] ?? ''] ===
              where.details.equals),
      );
      return matched
        .sort(
          (a, b) =>
            b.created_at.getTime() - a.created_at.getTime() ||
            b.id.localeCompare(a.id),
        )
        .slice(skip, skip + (take ?? matched.length));
    }),
    create: jest.fn(
      async ({ data }: { data: Omit<Fact, 'id' | 'created_at'> }) => {
        const row = {
          ...data,
          id: `fact-${facts.length}`,
          created_at: new Date(),
        };
        facts.push(row);
        return { id: row.id };
      },
    ),
  },
  audit_disclosure_receipts: {
    create: jest.fn(async () => ({ id: 'receipt-1' })),
  },
  audit_exceptional_grants: { findFirst: jest.fn(async () => null) },
};

function fact(tenant: string | null, route = 'login', at = 1): Fact {
  return {
    id: `fact-${tenant}-${at}`,
    action: 'auth.budget_ceiling_tripped',
    resource_type: 'login_budget',
    created_at: new Date(at * 1000),
    details: {
      tenant_id: tenant,
      route_class: route,
      ceiling: 'pair',
      window_seconds: 900,
      identifier_hash: 'private-account-hash',
      source_hash: 'private-source-hash',
      unexpected: 'owner@school.test',
    },
  };
}

describe('SEC-092 tenant security lockout read (real role and disclosure guards)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SecurityLockoutsController],
      providers: [
        SecurityLockoutsService,
        AuditDisclosureGuard,
        { provide: PrismaService, useValue: db },
        {
          provide: SECURITY_AUDIT_CAPABILITY_SOURCE,
          useValue: deniedByDefaultSecurityAuditCapabilities,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest();
          const name: string = req.headers['x-test-principal'];
          const principal = Object.entries(principals).find(
            ([id]) => id === name,
          )?.[1];
          if (!principal) throw new UnauthorizedException();
          req.user = {
            sub: name,
            tenant_id: principal.tenant,
            ...(req.headers['x-test-impersonate']
              ? { impersonationSessionId: 'session-1' }
              : {}),
          };
          reads.profiles.findUnique.mockResolvedValue({
            tenant_id: principal.tenant,
            organization_id: null,
            status: 'active',
            must_change_password: false,
          });
          reads.user_roles.findMany.mockResolvedValue([
            {
              role: principal.role,
              tenant_id: principal.tenant,
              organization_id: principal.school,
            },
            ...(name === 'mixed'
              ? [
                  {
                    role: 'owner',
                    tenant_id: principal.tenant,
                    organization_id: null,
                  },
                ]
              : []),
          ]);
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    facts.splice(
      0,
      facts.length,
      fact('tenant-a'),
      fact('tenant-a', 'ceremony', 2),
      fact('tenant-b', 'login', 3),
      fact(null, 'login', 4),
    );
    jest.clearAllMocks();
    db.profiles.findMany.mockResolvedValue([{ tenant_id: 'tenant-a' }]);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  const get = (principal = 'security', query = '') =>
    request(app.getHttpServer())
      .get(`/api/v1/security/lockouts${query}`)
      .set('x-test-principal', principal);

  it('reads sign-in and recovery events from its tenant only, with no identifiers, hashes or fact ids', async () => {
    const res = await get().expect(200);
    expect(res.body.data).toEqual([
      {
        occurred_at: new Date(2000).toISOString(),
        route_class: 'ceremony',
        ceiling: 'pair',
        window_seconds: 900,
      },
      {
        occurred_at: new Date(1000).toISOString(),
        route_class: 'login',
        ceiling: 'pair',
        window_seconds: 900,
      },
    ]);
    expect(res.body.has_more).toBe(false);
    expect(db.audit_disclosure_receipts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: 'tenant-a', kind: 'READ' }),
      }),
    );
    expect(db.control_plane_audit_facts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          details: { path: ['tenant_id'], equals: 'tenant-a' },
        }),
        take: 21,
      }),
    );
  });

  it('a second tenant sees only its own events and cannot select the first tenant', async () => {
    const res = await get('foreign').expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].occurred_at).toBe(new Date(3000).toISOString());
    await get('foreign', '?tenant_id=tenant-a').expect(403);
    expect(db.control_plane_audit_facts.findMany).toHaveBeenCalledTimes(1);
  });

  it.each(['local', 'teacher', 'owner', 'mixed'])(
    'refuses %s authority before reading facts',
    async (principal) => {
      await get(principal).expect(403);
      await get(principal, '?limit=101').expect(403);
      expect(db.control_plane_audit_facts.findMany).not.toHaveBeenCalled();
      expect(db.audit_disclosure_receipts.create).not.toHaveBeenCalled();
    },
  );

  it('refuses unauthenticated and impersonated reads', async () => {
    await get('missing').expect(401);
    await get().set('x-test-impersonate', 'true').expect(403);
    expect(db.control_plane_audit_facts.findMany).not.toHaveBeenCalled();
  });

  it('enforces bounded pages, excludes foreign rows from has_more, and validates query input', async () => {
    const first = await get('security', '?limit=1').expect(200);
    expect(first.body.data).toHaveLength(1);
    expect(first.body.has_more).toBe(true);
    const second = await get('security', '?limit=1&page=2').expect(200);
    expect(second.body.data[0].occurred_at).toBe(new Date(1000).toISOString());
    expect(second.body.has_more).toBe(false);
    await get('security', '?limit=101').expect(400);
    await get('security', '?page=0').expect(400);
    await get('security', '?limit=1.5').expect(400);
  });

  it('the existing refusal writer derives tenant attribution and the product reads that event', async () => {
    facts.splice(0);
    await recordLockoutEvent(
      { storage: new MemoryThrottlerStorage(), prisma: asPrisma(db) },
      {
        routeClass: 'ceremony',
        ceiling: 'ceiling',
        identifier: ' OWNER@school.test ',
        address: '203.0.113.7',
        windowSeconds: 900,
      },
      {},
    );
    expect(db.profiles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          email: { equals: 'owner@school.test', mode: 'insensitive' },
          tenant_id: { not: null },
        },
        take: 2,
        distinct: ['tenant_id'],
      }),
    );
    expect(facts).toHaveLength(1);
    const res = await get().expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].route_class).toBe('ceremony');
    expect(res.body.data[0].ceiling).toBe('ceiling');
    expect(JSON.stringify(res.body)).not.toContain('owner');
  });

  it('a refusal with no identifier stays platform-only without an attribution lookup', async () => {
    facts.splice(0);
    await recordLockoutEvent(
      { storage: new MemoryThrottlerStorage(), prisma: asPrisma(db) },
      {
        routeClass: 'login',
        ceiling: 'address',
        identifier: null,
        address: '203.0.113.7',
        windowSeconds: 60,
      },
      {},
    );
    expect(db.profiles.findMany).not.toHaveBeenCalled();
    expect(facts).toHaveLength(1);
    expect(facts[0].details.tenant_id).toBeNull();
    expect(facts[0].details.identifier_hash).toBeNull();
    const res = await get().expect(200);
    expect(res.body.data).toEqual([]);
  });

  it('attribution failure preserves the platform fact without disclosing it to a tenant', async () => {
    facts.splice(0);
    db.profiles.findMany.mockRejectedValueOnce(
      new Error('synthetic lookup failure'),
    );
    await recordLockoutEvent(
      { storage: new MemoryThrottlerStorage(), prisma: asPrisma(db) },
      {
        routeClass: 'login',
        ceiling: 'pair',
        identifier: 'owner@school.test',
        address: '203.0.113.7',
        windowSeconds: 900,
      },
      {},
    );
    expect(facts).toHaveLength(1);
    expect(facts[0].details.tenant_id).toBeNull();
    const res = await get().expect(200);
    expect(res.body.data).toEqual([]);
  });

  it('refuses disclosure when its receipt fails, before querying facts', async () => {
    db.audit_disclosure_receipts.create.mockRejectedValueOnce(
      new Error('synthetic receipt failure'),
    );
    await get().expect(500);
    expect(db.control_plane_audit_facts.findMany).not.toHaveBeenCalled();
  });

  it.each([
    { tenants: [] },
    { tenants: [{ tenant_id: 'tenant-a' }, { tenant_id: 'tenant-b' }] },
  ])(
    'unknown or ambiguous attribution stays platform-only (%j)',
    async ({ tenants }) => {
      facts.splice(0);
      db.profiles.findMany.mockResolvedValue(tenants);
      await recordLockoutEvent(
        { storage: new MemoryThrottlerStorage(), prisma: asPrisma(db) },
        {
          routeClass: 'login',
          ceiling: 'pair',
          identifier: 'owner+tag@school.test',
          address: '203.0.113.7',
          windowSeconds: 900,
        },
        {},
      );
      expect(facts[0].details.tenant_id).toBeNull();
      expect(db.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            email: { equals: 'owner+tag@school.test', mode: 'insensitive' },
          }),
        }),
      );
      const res = await get().expect(200);
      expect(res.body.data).toEqual([]);
    },
  );
});
