import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';
import {
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  deniedByDefaultSecurityAuditCapabilities,
} from '../common/capabilities/security-audit.capabilities';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma, matches, Row } from '../common/testing/in-memory-where';
import { SettingsAdminController } from '../settings/settings-admin.controller';
import { SettingsAiService } from '../settings/settings-ai.service';
import { SettingsService } from '../settings/settings.service';
import { SecurityEventsController } from './security-events.controller';
import { SecuritySessionsService } from './security-sessions.service';
import { SecurityService } from './security.service';
import { SameTenantUserGuard } from './same-tenant-user.guard';

// Siblings of AZ-010 / INV-TENANCY-035's audit-resolution fix. Feature 78
// FR-012/013 require school predicates on these reads too. DisclosureGuard is
// REAL, not replaced by an unconditional allow; it does not narrow schools.
const TENANT = 'tenant-a';
const OTHER_TENANT = 'tenant-b';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const SCHOOL_ROW_A = 'school-row-a';
const SCHOOL_ROW_B = 'school-row-b';
const CALLER = 'admin-a';
const USER_A = 'user-a';
const USER_B = 'user-b';
const profiles: Row[] = [
  { id: CALLER, tenant_id: TENANT, organization_id: SCHOOL_A },
  { id: USER_A, tenant_id: TENANT, organization_id: SCHOOL_A },
  { id: USER_B, tenant_id: TENANT, organization_id: SCHOOL_B },
];
const event = (id: string, tenant: string, user: string) => ({
  id,
  tenant_id: tenant,
  user_id: user,
  event_type: 'security-observation',
  description: `Synthetic event ${id}`,
  severity: 'medium',
  created_at: new Date('2026-12-01T00:00:00Z'),
  resolved: false,
  assertion_class: 'SERVER_AUTHORITATIVE',
});
const events: Row[] = [
  event('event-school-a', TENANT, USER_A),
  event('event-school-b', TENANT, USER_B),
  event('event-other-tenant', OTHER_TENANT, 'foreign-user'),
];
const auditRows: Row[] = [
  {
    id: 'audit-school-a',
    tenant_id: TENANT,
    school_id: SCHOOL_ROW_A,
    fact_class: 'AUTHORITATIVE',
  },
  {
    id: 'audit-school-b',
    tenant_id: TENANT,
    school_id: SCHOOL_ROW_B,
    fact_class: 'AUTHORITATIVE',
  },
  {
    id: 'audit-other-tenant',
    tenant_id: OTHER_TENANT,
    school_id: SCHOOL_ROW_B,
    fact_class: 'AUTHORITATIVE',
  },
  {
    id: 'audit-telemetry',
    tenant_id: TENANT,
    school_id: SCHOOL_ROW_A,
    fact_class: 'CLIENT_TELEMETRY',
  },
];
const table = (rows: Row[]) => ({
  findMany: jest.fn(async ({ where, take }: { where: Row; take?: number }) =>
    rows.filter((row) => matches(row, where)).slice(0, take ?? rows.length),
  ),
  count: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.filter((row) => matches(row, where)).length,
  ),
  findFirst: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.find((row) => matches(row, where)) ?? null,
  ),
});
const db = {
  schools: table([
    { id: SCHOOL_ROW_A, organization_id: SCHOOL_A, tenant_id: TENANT },
    { id: SCHOOL_ROW_B, organization_id: SCHOOL_B, tenant_id: TENANT },
  ]),
  profiles: table(profiles),
  security_audit_events: table(events),
  security_audit_log: table(events),
  audit_logs: table(auditRows),
  audit_disclosure_receipts: {
    create: jest.fn(async () => ({ id: 'disclosure-receipt' })),
  },
};

const routes = [
  ['/security/audit-logs', 'event-school-a', 'event-school-b'],
  ['/settings/audit-logs', 'audit-school-a', 'audit-school-b'],
  ['/settings/security-logs', 'event-school-a', 'event-school-b'],
] as const;

describe('B60-R2 audit-read siblings retain tenant AND school isolation', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const prisma = asPrisma(db);
    const sessions = new SecuritySessionsService(prisma);
    const settings = new SettingsAiService(prisma);
    const moduleRef = await Test.createTestingModule({
      controllers: [SecurityEventsController, SettingsAdminController],
      providers: [
        SameTenantUserGuard,
        AuditDisclosureGuard,
        { provide: PrismaService, useValue: db },
        {
          provide: SECURITY_AUDIT_CAPABILITY_SOURCE,
          useValue: deniedByDefaultSecurityAuditCapabilities,
        },
        {
          provide: SecurityService,
          useValue: {
            fetchAuditLogs: sessions.fetchAuditLogs.bind(sessions),
          },
        },
        {
          provide: SettingsService,
          useValue: {
            findAuditLogs: settings.findAuditLogs.bind(settings),
            findSecurityAuditLogs:
              settings.findSecurityAuditLogs.bind(settings),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().user = {
            sub: CALLER,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest();
          req.userRoles = ['admin'];
          req.authorizedRoles = ['admin'];
          if (req.headers['x-test-no-scope'] === 'true') return true;
          req.organizationScope = {
            tenantWide: req.headers['x-test-tenant-wide'] === 'true',
            organizationIds: [SCHOOL_A],
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() => jest.clearAllMocks());

  it.each(routes)(
    'B60-R2: school-A administrator must not receive school-B facts from %s',
    async (path, localId) => {
      const res = await request(app.getHttpServer()).get(`/api/v1${path}`);
      expect(res.status).toBe(200);
      const rows: Row[] = Array.isArray(res.body) ? res.body : res.body.data;
      expect(rows.map((row) => row.id)).toEqual([localId]);
      if (path === '/security/audit-logs') expect(res.body.meta.total).toBe(1);
    },
  );

  it('B60-R2: the security audit total must exclude sibling-school facts too', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/security/audit-logs',
    );
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(1);
  });

  it.each(routes)(
    'B60-R2: missing school authority fails closed at %s',
    async (path) => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1${path}`)
        .set('x-test-no-scope', 'true');
      expect(res.status).toBe(200);
      const rows: Row[] = Array.isArray(res.body) ? res.body : res.body.data;
      expect(rows).toEqual([]);
      if (path === '/security/audit-logs') expect(res.body.meta.total).toBe(0);
    },
  );

  it.each(routes)(
    'B60-R2 control: tenant-wide administrator reads both own-tenant schools at %s',
    async (path, localId, siblingId) => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1${path}`)
        .set('x-test-tenant-wide', 'true');
      expect(res.status).toBe(200);
      const rows: Row[] = Array.isArray(res.body) ? res.body : res.body.data;
      expect(rows.map((row) => row.id)).toEqual([localId, siblingId]);
      expect(JSON.stringify(rows)).not.toContain('other-tenant');
      expect(JSON.stringify(rows)).not.toContain('audit-telemetry');
      if (path !== '/settings/security-logs') {
        expect(db.audit_disclosure_receipts.create).toHaveBeenCalledTimes(1);
      }
    },
  );
});
