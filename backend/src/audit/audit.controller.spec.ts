import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { CROSS_TENANT_RESOURCE_TARGET_KEY } from '../auth/cross-tenant-resource-target.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AuthUser } from '../auth/authenticated-request.interface';
import { CreateAuditLogDto } from './dto/create-audit-log.dto';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AuditExportService } from './audit-export.service';
import { AuditVerifyService } from './audit-verify.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import {
  hmacAuditCheckpointSigner,
  type AuditCheckpointMirror,
} from './audit-checkpoint.port';
import { sealPendingAuditFacts } from './audit-chain.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { SecurityAuditCreateExportDto } from './dto/security-audit.dto';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityAuditController } from './security-audit.controller';
import { AuditDisclosureGuard } from './audit-disclosure.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import {
  budgetCounterStore,
  budgetGuardHarness,
} from '../common/abuse-budget/abuse-budget.spec-helper';
import {
  AUTH_LOGIN_BUDGET,
  PROVIDER_TEST_BUDGET,
  SEARCH_QUERY_BUDGET,
} from '../common/abuse-budget/abuse-budget-routes.helper';
import { ABUSE_BUDGET_CONFIG } from '../common/abuse-budget/abuse-budget.config';
import { ProductionSignalService } from './production-signal.service';
import { ApiProviderObservabilityController } from './api-provider-observability.controller';
import { ApiProviderObservabilityService } from './api-provider-observability.service';
import {
  CURRENT,
  evidenceLinksDouble,
  OP,
  passingTrace,
  STALE,
} from './api-provider-observability.spec-helper';

describe('AuditController', () => {
  let controller: AuditController;

  const mockAuditService = {
    record: jest.fn().mockResolvedValue({ id: 'audit-1' }),
  };
  const mockAuditSearch = {
    search: jest.fn().mockResolvedValue({ data: [], meta: {} }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [
        { provide: AuditService, useValue: mockAuditService },
        { provide: AuditSearchService, useValue: mockAuditSearch },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuditController>(AuditController);
  });

  afterEach(() => jest.clearAllMocks());

  const mockReq = (user?: Record<string, unknown>) =>
    ({
      user: user ?? { sub: 'user-1', tenant_id: 'tenant-1' },
      ip: '10.0.0.1',
      headers: { 'user-agent': 'jest' },
    }) as any;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // Feature 15 FR-002 / O-15-2 (DECIDED): a client-authored entry is not audit
  // evidence, so POST /audit-logs is removed from every enabled profile. The
  // legacy route refuses every caller (deny by default, OWNER-GRANT-001) with
  // RELEASE.OPERATION.DISABLED and never reaches the audit writer.
  it('refuses a well-formed client audit entry: client entries never become audit facts', async () => {
    const dto: CreateAuditLogDto = {
      action: 'void_invoice',
      entity_type: 'invoice',
      entity_id: '11111111-1111-1111-1111-111111111111',
      metadata: { reason: 'duplicate' },
    };

    await expect(controller.create(dto, mockReq())).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(mockAuditService.record).not.toHaveBeenCalled();
  });

  it('refuses a caller with a tenant but no actor, before recording', async () => {
    const error = await controller
      .create({ action: 'x' }, mockReq({ tenant_id: 'tenant-1' }))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect(error).not.toBeInstanceOf(UnauthorizedException);
    expect(error).toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(mockAuditService.record).not.toHaveBeenCalled();
  });

  it('never records a body-supplied tenant (the route records nothing at all)', async () => {
    const dto = {
      action: 'suspend_school',
      // A forged tenant_id in the body must be ignored entirely.
      tenant_id: 'attacker-tenant',
    } as unknown as CreateAuditLogDto;

    await expect(
      controller.create(dto, mockReq({ sub: 'u9', tenant_id: 'real-tenant' })),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(mockAuditService.record).not.toHaveBeenCalled();
  });

  describe('GET /audit-logs (search)', () => {
    const searchReq = (
      extra: Partial<RoleScopedRequest>,
      user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' },
    ): RoleScopedRequest => ({ ...extra, user });
    const query = Object.assign(new AuditSearchQueryDto(), {});

    it('admits only platform_admin, admin and school_admin on the route (wrong role denied)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        AuditController.prototype.search,
      );
      expect(roles).toEqual([
        UserRole.PLATFORM_ADMIN,
        UserRole.ADMIN,
        UserRole.SCHOOL_ADMIN,
      ]);
      expect(roles).not.toContain(UserRole.TEACHER);
      expect(roles).not.toContain(UserRole.PARENT);
    });

    it('passes operator=true only for a global platform_admin role row', async () => {
      await controller.search(
        query,
        searchReq(
          {
            authorizedRoleRows: [
              { role: 'platform_admin', organization_id: null },
            ],
            organizationScope: { tenantWide: true, organizationIds: [] },
          },
          { sub: 'op-1' },
        ),
      );
      expect(mockAuditSearch.search).toHaveBeenCalledWith(
        {
          tenantId: null,
          actorId: 'op-1',
          operator: true,
          organizationIds: [],
        },
        query,
      );
    });

    it('denies operator to a tenant-scoped platform_admin row (JWT tenant set)', async () => {
      await controller.search(
        query,
        searchReq(
          {
            authorizedRoleRows: [
              { role: 'platform_admin', organization_id: null },
            ],
            organizationScope: { tenantWide: true, organizationIds: [] },
          },
          { sub: 'op-1', tenant_id: 'tenant-1' },
        ),
      );
      expect(mockAuditSearch.search).toHaveBeenCalledWith(
        {
          tenantId: 'tenant-1',
          actorId: 'op-1',
          operator: false,
          organizationIds: [],
        },
        query,
      );
    });

    it('denies operator to a school-scoped platform_admin row (no JWT tenant)', async () => {
      await controller.search(
        query,
        searchReq(
          {
            authorizedRoleRows: [
              { role: 'platform_admin', organization_id: 'school-1' },
            ],
            organizationScope: {
              tenantWide: false,
              organizationIds: ['school-1'],
            },
          },
          { sub: 'op-1' },
        ),
      );
      expect(mockAuditSearch.search).toHaveBeenCalledWith(
        {
          tenantId: null,
          actorId: 'op-1',
          operator: false,
          organizationIds: ['school-1'],
        },
        query,
      );
    });

    it('declares tenant_id as a cross-tenant resource target so the operator filter reaches the guard', () => {
      expect(
        Reflect.getMetadata(
          CROSS_TENANT_RESOURCE_TARGET_KEY,
          AuditController.prototype.search,
        ),
      ).toEqual({ query: ['tenant_id'] });
    });

    it('passes a school administrator their JWT tenant and school scope, not operator', async () => {
      await controller.search(
        query,
        searchReq({
          authorizedRoleRows: [
            { role: 'school_admin', organization_id: 'school-1' },
          ],
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-1'],
          },
        }),
      );
      expect(mockAuditSearch.search).toHaveBeenCalledWith(
        {
          tenantId: 'tenant-1',
          actorId: 'user-1',
          operator: false,
          organizationIds: ['school-1'],
        },
        query,
      );
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 78 D3/D4 anchors: an in-memory Prisma double that honours the
// where/orderBy/take shapes the real audit export, chain and verify code
// issue, so the REAL services run end to end (no live database, no keys).
// ---------------------------------------------------------------------------
type F78Row = Record<string, any>;
const f78Norm = (x: unknown) =>
  x instanceof Date ? x.getTime() : typeof x === 'bigint' ? Number(x) : x;
function f78Cond(v: unknown, c: unknown): boolean {
  if (c === undefined) return true;
  if (c === null) return v === null || v === undefined;
  if (typeof c === 'object' && !(c instanceof Date)) {
    const o = c as Record<string, unknown>;
    const x = f78Norm(v) as number;
    if ('not' in o && (o.not === null ? v == null : x === f78Norm(o.not)))
      return false;
    if ('gte' in o && !(v != null && x >= (f78Norm(o.gte) as number)))
      return false;
    if ('lte' in o && !(v != null && x <= (f78Norm(o.lte) as number)))
      return false;
    if ('gt' in o && !(v != null && x > (f78Norm(o.gt) as number)))
      return false;
    if ('lt' in o && !(v != null && x < (f78Norm(o.lt) as number)))
      return false;
    return true;
  }
  return f78Norm(v) === f78Norm(c);
}
function f78Table(name: string, rows: F78Row[], log: string[]) {
  const filter = (where: F78Row = {}) =>
    rows.filter((r) =>
      Object.entries(where).every(([k, c]) => f78Cond(r[k], c)),
    );
  const sort = (list: F78Row[], orderBy: unknown) => {
    const specs = ([] as F78Row[])
      .concat((orderBy as F78Row) ?? [])
      .flatMap((o) => Object.entries(o));
    return [...list].sort((a, b) => {
      for (const [k, d] of specs) {
        const x = f78Norm(a[k]) as number;
        const y = f78Norm(b[k]) as number;
        if (x !== y) return (x < y ? -1 : 1) * (d === 'asc' ? 1 : -1);
      }
      return 0;
    });
  };
  return {
    findMany: async (a: F78Row = {}) => {
      log.push(`${name}.findMany`);
      return sort(filter(a.where), a.orderBy)
        .slice(0, a.take ?? Infinity)
        .map((r) => ({ ...r }));
    },
    findFirst: async (a: F78Row = {}) => {
      log.push(`${name}.findFirst`);
      const hit = sort(filter(a.where), a.orderBy)[0];
      return hit ? { ...hit } : null;
    },
    count: async (a: F78Row = {}) => filter(a.where).length,
    create: async ({ data }: { data: F78Row }) => {
      if (
        name === 'audit_chain_checkpoints' &&
        rows.some(
          (r) =>
            r.chain_scope === data.chain_scope &&
            f78Norm(r.through_sequence) === f78Norm(data.through_sequence),
        )
      ) {
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        granted_at: new Date(),
        ...data,
      };
      rows.push(row);
      log.push(`${name}.create${data.kind ? `:${data.kind}` : ''}`);
      return { ...row };
    },
    updateMany: async ({ where, data }: { where: F78Row; data: F78Row }) => {
      const hit = filter(where);
      hit.forEach((r) => Object.assign(r, data));
      log.push(`${name}.updateMany`);
      return { count: hit.length };
    },
  };
}
const F78_TABLES = [
  'audit_logs',
  'audit_chain_heads',
  'audit_chain_checkpoints',
  'audit_export_snapshots',
  'audit_disclosure_receipts',
  'audit_verification_runs',
  'audit_exceptional_grants',
  'schools',
] as const;
type F78Db = Record<(typeof F78_TABLES)[number], F78Row[]>;
function f78Prisma(db: F78Db) {
  const log: string[] = [];
  const prisma: F78Row = { log, db };
  for (const t of F78_TABLES) prisma[t] = f78Table(t, db[t], log);
  prisma.$transaction = (fn: (tx: unknown) => unknown) => fn(prisma);
  // lockChainHead: INSERT ... ON CONFLICT DO NOTHING, then SELECT ... FOR UPDATE.
  prisma.$executeRaw = async (
    _s: TemplateStringsArray,
    scope: string,
    tenantId: string,
    hash: string,
  ) => {
    if (!db.audit_chain_heads.some((h) => h.chain_scope === scope)) {
      db.audit_chain_heads.push({
        chain_scope: scope,
        tenant_id: tenantId,
        last_sequence: BigInt(0),
        last_hash: hash,
        updated_at: new Date(),
      });
    }
    return 1;
  };
  prisma.$queryRaw = async (
    _s: TemplateStringsArray,
    scope: string,
    tenantId: string,
  ) =>
    db.audit_chain_heads
      .filter((h) => h.chain_scope === scope && h.tenant_id === tenantId)
      .map((h) => ({ ...h }));
  return prisma as unknown as PrismaService & { log: string[]; db: F78Db };
}
function f78World(facts: number) {
  const db = Object.fromEntries(
    F78_TABLES.map((t) => [t, [] as F78Row[]]),
  ) as F78Db;
  for (let n = 1; n <= facts; n += 1) db.audit_logs.push(f78Fact(n));
  return db;
}
/** A backup/restore: a deep copy of the primary store; the mirror is NOT restored. */
function f78Fact(n: number): F78Row {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    tenant_id: F78_TENANT,
    school_id: '33333333-3333-4333-8333-333333333333',
    user_id: '44444444-4444-4444-8444-444444444444',
    action: 'UPDATE',
    resource_type: 'invoice',
    resource_id: '55555555-5555-4555-8555-555555555555',
    status: 'success',
    fact_class: 'AUTHORITATIVE',
    catalogue_operation_id: 'BP-FINANCE-INVOICE-UPDATE-001',
    intent_id: null,
    outcome_version: 1,
    correction_of: null,
    changes: { amount: `secret-payload-${n}` },
    ip_address: '203.0.113.9',
    user_agent: 'Mozilla/5.0 (X11; Linux x86_64)',
    ip_pseudonym: null,
    ua_class: null,
    created_at: new Date(Date.UTC(2026, 10, 1, 0, n)),
    chain_scope: null,
    sequence: null,
    prev_hash: null,
    event_hash: null,
  };
}
const F78_TENANT = '11111111-1111-4111-8111-111111111111';
function f78Custody() {
  const store = new Map<string, string>();
  const mirror: AuditCheckpointMirror = {
    put: async (scope, seq, doc) => {
      store.set(`${scope}:${seq}`, doc);
      return `mirror://${scope}/${seq}`;
    },
    get: async (scope, seq) => store.get(`${scope}:${seq}`) ?? null,
  };
  const signer = hmacAuditCheckpointSigner(
    'f78-test-key-v1',
    Buffer.from('feature-78-anchor-key', 'utf8'),
  );
  return { signer, mirror };
}
function f78Services(prisma: PrismaService, custody = f78Custody()) {
  const alerts = new AuditIntegrityAlertService(prisma);
  return {
    exports: new AuditExportService(
      prisma,
      custody.signer,
      custody.mirror,
      alerts,
    ),
    verify: new AuditVerifyService(
      prisma,
      custody.signer,
      custody.mirror,
      alerts,
    ),
    custody,
  };
}
const f78ExportDto = (intent = '66666666-6666-4666-8666-666666666666') =>
  ({
    intent_id: intent,
    purpose: 'LEGAL_HOLD',
    purpose_reference: 'CASE-2026-11',
    window_start: '2026-11-01T00:00:00.000Z',
    window_end: '2026-11-02T00:00:00.000Z',
    recipient: 'school counsel',
    destination: 'counsel secure share',
    irreversible_disclosure_acknowledged: true,
  }) as SecurityAuditCreateExportDto;

describe('AuditController', () => {
  // Test-only grant: the shipped source denies every capability (OWNER-GRANT-001).
  const caps = {
    holds: (roles: readonly string[], cap: string) =>
      roles.includes('admin') && cap === 'audit.export',
  };
  const adminReq = () => ({
    user: {
      sub: '77777777-7777-4777-8777-777777777777',
      tenant_id: F78_TENANT,
    },
    userRoles: ['admin'],
    organizationScope: { tenantWide: true, organizationIds: [] as string[] },
    headers: { 'x-correlation-id': 'corr-78' },
  });
  const supportReq = () => ({
    user: {
      sub: '88888888-8888-4888-8888-888888888888',
      tenant_id: F78_TENANT,
      impersonationSessionId: 'imp-1',
    },
    userRoles: ['platform_admin'],
    headers: {},
  });

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  function build(facts: number) {
    const prisma = f78Prisma(f78World(facts));
    const { exports } = f78Services(prisma);
    return {
      prisma,
      controller: new SecurityAuditController(exports, prisma, caps),
    };
  }

  it('exports a stable redacted cohort under the export lifecycle and records the disclosure receipt before granting bytes', async () => {
    const { prisma, controller } = build(5);
    const dto = f78ExportDto();
    const created = await controller.create(dto, adminReq());
    expect(created).toMatchObject({
      status: 'READY',
      scope_kind: 'TENANT',
      declared_total: 5,
      completeness: 'COMPLETE',
    });
    expect(
      prisma.db.audit_disclosure_receipts.filter(
        (r) => r.kind === 'EXPORT_CREATED',
      ),
    ).toHaveLength(1);

    // Stable cohort: later facts are sealed; the same intent replays the
    // same snapshot and status reads return the captured manifest.
    prisma.db.audit_logs.push(f78Fact(6), f78Fact(7));
    await sealPendingAuditFacts(prisma, F78_TENANT);
    const replay = await controller.create(dto, adminReq());
    expect(replay.id).toBe(created.id);
    expect(replay.manifest_digest).toBe(created.manifest_digest);
    const status = await controller.get(created.id, {}, adminReq());
    expect(status.manifest_digest).toBe(created.manifest_digest);

    const res = { setHeader: jest.fn() };
    const file = await controller.download(
      created.id,
      {},
      adminReq(),
      res as never,
    );
    // The DOWNLOAD receipt is committed before the handler returns, i.e.
    // before any byte exists; the artifact's fact pages are read only after.
    const receiptAt = prisma.log.lastIndexOf(
      'audit_disclosure_receipts.create:DOWNLOAD',
    );
    expect(receiptAt).toBeGreaterThan(-1);
    const receipt = prisma.db.audit_disclosure_receipts.find(
      (r) => r.kind === 'DOWNLOAD',
    )!;
    expect(receipt).toMatchObject({
      tenant_id: F78_TENANT,
      actor_kind: 'TENANT_PRINCIPAL',
      snapshot_id: created.id,
      correlation_id: 'corr-78',
    });
    expect(receipt.capability_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');

    let text = '';
    for await (const chunk of file.getStream()) text += String(chunk);
    expect(
      prisma.log.indexOf('audit_logs.findMany', receiptAt),
    ).toBeGreaterThan(receiptAt);
    const lines = text
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    expect(lines[0]).toMatchObject({
      type: 'manifest',
      manifest: { digest: created.manifest_digest, fact_count: 5 },
    });
    const facts = lines.filter((l) => l.type === 'fact').map((l) => l.entry);
    expect(facts.map((f) => f.sequence)).toEqual([1, 2, 3, 4, 5]);
    for (const f of facts) {
      expect(f).not.toHaveProperty('changes');
      expect(f).not.toHaveProperty('ip_address');
      expect(f).not.toHaveProperty('user_agent');
      expect(f.changes_digest).toMatch(/^[0-9a-f]{64}$/);
      expect(f.ip_pseudonym).toBe('203.0.113.0/24');
    }
    expect(text).not.toMatch(/secret-payload|203\.0\.113\.9|Mozilla/);
    expect(lines[lines.length - 1]).toEqual({
      type: 'end',
      fact_count: 5,
      completeness: 'COMPLETE',
    });
  });

  it('denies an unauthorized support principal both the audit read and the evidence export with an identity-opaque error and no payload leakage', async () => {
    const { prisma, controller } = build(3);
    const guard = new AuditDisclosureGuard(
      {
        getAllAndOverride: () => ({
          route: 'GET /settings/audit-logs',
          scope: 'tenant',
        }),
      } as never,
      prisma,
      caps,
    );
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => supportReq() }),
    };
    const readDenied = await guard
      .canActivate(context as never)
      .catch((e: unknown) => e);
    const exportDenied = await controller
      .create(
        {
          ...f78ExportDto(),
          tenant_id: F78_TENANT,
        } as SecurityAuditCreateExportDto,
        supportReq(),
      )
      .catch((e: unknown) => e);
    const downloadDenied = await controller
      .download(
        '99999999-9999-4999-8999-999999999999',
        { tenant_id: F78_TENANT },
        supportReq(),
        { setHeader: jest.fn() } as never,
      )
      .catch((e: unknown) => e);
    const bodies = [readDenied, exportDenied, downloadDenied].map((e) => {
      expect(e).toBeInstanceOf(DomainException);
      expect((e as DomainException).getStatus()).toBe(403);
      return (e as DomainException).getResponse();
    });
    // Identity-opaque: one body for every cause, no tenant, no fact content.
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
    expect(bodies[0]).toEqual({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
      message: 'This audit operation is not available.',
      details: null,
    });
    expect(JSON.stringify(bodies)).not.toMatch(
      new RegExp(`${F78_TENANT}|secret-payload|invoice|platform_admin`),
    );
    // Nothing was sealed, captured or disclosed; every denial left a receipt.
    expect(prisma.db.audit_export_snapshots).toHaveLength(0);
    expect(prisma.db.audit_logs.every((r) => r.sequence === null)).toBe(true);
    const kinds = prisma.db.audit_disclosure_receipts.map((r) => r.kind);
    expect(kinds).toEqual(['DENIED', 'DENIED', 'DENIED']);
    expect(prisma.log).not.toContain('audit_logs.findMany');
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY journey', () => {
  it('BP-BLUEPRINT-0413-AC-001 many legitimate users behind one address keep working while an attacker naming a victim is limited alone', async () => {
    const { attempt } = budgetGuardHarness();
    const nat = '198.51.100.200';
    const victim = 'victim@school.test';
    const attacker: string[] = [];
    for (let i = 0; i < 300; i += 1) {
      attacker.push(
        (await attempt(AUTH_LOGIN_BUDGET, { ip: nat, body: { email: victim } }))
          .outcome,
      );
    }
    let loginsOk = 0;
    let searchesOk = 0;
    for (let u = 0; u < 200; u += 1) {
      const login = await attempt(AUTH_LOGIN_BUDGET, {
        ip: nat,
        body: { email: `staff-${u}@school.test` },
      });
      if (login.outcome === 'ok') loginsOk += 1;
      const search = await attempt(SEARCH_QUERY_BUDGET, {
        ip: nat,
        user: { sub: `staff-${u}`, tenant_id: 'tenant-1' },
      });
      if (search.outcome === 'ok') searchesOk += 1;
    }
    let probes = 0;
    for (let i = 0; i < 40; i += 1) {
      const probe = await attempt(PROVIDER_TEST_BUDGET, {
        ip: nat,
        params: { type: 'email' },
        body: { provider: 'resend' },
        user: { sub: `admin-${i % 4}`, tenant_id: 'tenant-1' },
      });
      if (probe.outcome === 'ok') probes += 1;
    }

    expect(loginsOk).toBe(200);
    expect(searchesOk).toBe(200);
    const pairLimit =
      ABUSE_BUDGET_CONFIG.operations['auth.login'].limits.origin_target!;
    expect(attacker.filter((o) => o === 'ok')).toHaveLength(pairLimit);
    expect(attacker.at(-1)).toBe(ErrorCode.ABUSE_BUDGET_EXCEEDED);
    expect(
      (
        await attempt(AUTH_LOGIN_BUDGET, {
          ip: '192.0.2.200',
          body: { email: victim },
        })
      ).outcome,
    ).toBe('ok');
    expect(probes).toBeLessThanOrEqual(
      ABUSE_BUDGET_CONFIG.operations['integrations.provider-test'].limits
        .target!,
    );
  });

  it('BP-BLUEPRINT-0414-AC-001 the operation evidence view reports an operation incomplete when its artifact binding is stale', async () => {
    const fresh = 'attendance.mark';
    const links = [
      ...passingTrace(STALE),
      ...passingTrace(CURRENT).map((l) => ({ ...l, operationId: fresh })),
    ];
    const { prisma } = evidenceLinksDouble(links);
    const signals = new ProductionSignalService();
    const observability = new ApiProviderObservabilityService(
      prisma as never,
      signals,
    );
    jest.spyOn(observability, 'currentBinding').mockReturnValue(CURRENT);
    const budgets = new AbuseBudgetService(
      budgetCounterStore().prisma as never,
      signals,
    );
    const view = new ApiProviderObservabilityController(observability, budgets);

    const page = await view.evidence({ limit: 25 } as never, {
      user: { sub: 'reviewer-1' },
    });

    expect(page.artifact_bound).toBe(true);
    expect(page.activates).toBe(false);
    const stale = page.data.find((d) => d.operation_id === OP)!;
    expect(stale.acceptance).toBe('incomplete');
    expect(stale.completion).toBe('incomplete');
    expect(Object.values(stale.links).every((s) => s === 'stale')).toBe(true);
    expect(stale.evidence.authorization_mutation).toBe('stale');
    expect(stale.reasons).toEqual(
      expect.arrayContaining([
        'chain_stale:implementation',
        'evidence_stale:authorization_mutation',
      ]),
    );
    const current = page.data.find((d) => d.operation_id === fresh)!;
    expect(current).toMatchObject({
      acceptance: 'accepted',
      completion: 'complete',
      reasons: [],
    });
  });
});
