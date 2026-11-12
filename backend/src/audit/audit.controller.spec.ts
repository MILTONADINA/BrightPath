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

  it('records an audit entry, mapping entity_* to resource_* and metadata to changes', async () => {
    const dto: CreateAuditLogDto = {
      action: 'void_invoice',
      entity_type: 'invoice',
      entity_id: '11111111-1111-1111-1111-111111111111',
      metadata: { reason: 'duplicate' },
    };

    await controller.create(dto, mockReq());

    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'void_invoice',
        resourceType: 'invoice',
        resourceId: '11111111-1111-1111-1111-111111111111',
        changes: { reason: 'duplicate' },
      }),
    );
  });

  it('refuses (401) a caller with a tenant but no actor, before recording', async () => {
    await expect(
      controller.create({ action: 'x' }, mockReq({ tenant_id: 'tenant-1' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(mockAuditService.record).not.toHaveBeenCalled();
  });

  it('derives tenant_id from the JWT and never trusts a body-supplied tenant', async () => {
    const dto = {
      action: 'suspend_school',
      // A forged tenant_id in the body must be ignored entirely.
      tenant_id: 'attacker-tenant',
    } as unknown as CreateAuditLogDto;

    await controller.create(
      dto,
      mockReq({ sub: 'u9', tenant_id: 'real-tenant' }),
    );

    const arg = mockAuditService.record.mock.calls[0][0];
    expect(arg.tenantId).toBe('real-tenant');
    expect(arg.tenantId).not.toBe('attacker-tenant');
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
        { tenantId: null, operator: true, organizationIds: [] },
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
        { tenantId: 'tenant-1', operator: false, organizationIds: [] },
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
        { tenantId: null, operator: false, organizationIds: ['school-1'] },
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
          operator: false,
          organizationIds: ['school-1'],
        },
        query,
      );
    });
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
