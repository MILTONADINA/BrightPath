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
