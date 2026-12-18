import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ParentsController } from './parents.controller';
import { ParentsConsentsController } from './parents-consents.controller';
import { ParentsService } from './parents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ParentsController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: ParentsController & ParentsConsentsController;

  const mockParentsService = {
    getParentChildren: jest.fn(),
    getParentLinkedStudents: jest.fn(),
    getParentChildrenActive: jest.fn(),
    getParentalConsents: jest.fn(),
    respondToConsent: jest.fn(),
    getConsentRecords: jest.fn(),
    grantConsent: jest.fn(),
  };

  const mockPrisma = {
    $queryRaw: jest.fn(),
    user_roles: { findMany: jest.fn() },
    parental_consents: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ParentsController, ParentsConsentsController],
      providers: [
        { provide: ParentsService, useValue: mockParentsService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<ParentsController>(ParentsController);
    const consents = module.get<ParentsConsentsController>(
      ParentsConsentsController,
    );
    controller = Object.assign(Object.create(null), base, consents) as any;
    for (const ctrl of [base, consents]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getChildren', () => {
    it('should call parentsService.getParentChildren after access validation', async () => {
      mockParentsService.getParentChildren.mockResolvedValue([
        { id: 'child-1' },
      ]);
      // Admin role is taken from the tenant-scoped req.userRoles attached by
      // RolesGuard — NOT from an unscoped user_roles query (IDOR fix).
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['admin'],
      } as any;

      const result = await controller.getChildren(req, 'parent-1');

      expect(result).toEqual([{ id: 'child-1' }]);
      expect(mockParentsService.getParentChildren).toHaveBeenCalledWith(
        'tenant-1',
        'parent-1',
      );
    });

    it('should throw ForbiddenException when non-admin parent accesses another parent data', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: null },
      ]);
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
      } as any;

      await expect(controller.getChildren(req, 'other-parent')).rejects.toThrow(
        'Your role does not authorize this parent data',
      );
    });

    it('should allow parent to access their own data', async () => {
      mockParentsService.getParentChildren.mockResolvedValue([]);
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
      } as any;

      const result = await controller.getChildren(req, 'user-1');

      expect(result).toEqual([]);
    });

    it('IDOR: admin role held in ANOTHER tenant does NOT bypass the own-data check', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'parent', organization_id: null },
      ]);
      // RolesGuard only attaches roles held in the CURRENT JWT tenant. A caller
      // who is admin elsewhere but only a parent here has userRoles=['parent'],
      // so the admin bypass must NOT trigger for another parent's children.
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
      } as any;

      await expect(controller.getChildren(req, 'other-parent')).rejects.toThrow(
        'Your role does not authorize this parent data',
      );
      expect(mockParentsService.getParentChildren).not.toHaveBeenCalledWith(
        'tenant-1',
        'other-parent',
      );
    });
  });

  describe('getLinkedStudents', () => {
    it('should call parentsService.getParentLinkedStudents', async () => {
      mockParentsService.getParentLinkedStudents.mockResolvedValue([]);
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['admin'],
      } as any;

      await controller.getLinkedStudents(req, 'parent-1');

      expect(mockParentsService.getParentLinkedStudents).toHaveBeenCalledWith(
        'tenant-1',
        'parent-1',
      );
    });
  });

  describe('getActiveChildren', () => {
    it('should call parentsService.getParentChildrenActive', async () => {
      mockParentsService.getParentChildrenActive.mockResolvedValue([]);
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['admin'],
      } as any;

      await controller.getActiveChildren(req, 'parent-1');

      expect(mockParentsService.getParentChildrenActive).toHaveBeenCalledWith(
        'tenant-1',
        'parent-1',
      );
    });
  });

  describe('getConsents', () => {
    it('should call parentsService.getParentalConsents', async () => {
      mockParentsService.getParentalConsents.mockResolvedValue([]);
      // Admin bypass now reads the tenant-scoped req.userRoles attached by
      // RolesGuard, NOT an unscoped user_roles query (IDOR fix).
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['admin'],
      } as any;

      await controller.getConsents(req, 'parent-1');

      expect(mockParentsService.getParentalConsents).toHaveBeenCalledWith(
        'tenant-1',
        'parent-1',
        undefined,
      );
    });
  });

  describe('respondToConsent', () => {
    it('should call parentsService.respondToConsent for the consent owner', async () => {
      mockPrisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'parent-1',
        students: { organization_id: 'school-a' },
      });
      mockParentsService.respondToConsent.mockResolvedValue({ success: true });
      // Admin bypass now reads the tenant-scoped req.userRoles attached by
      // RolesGuard, NOT an unscoped user_roles query (IDOR fix).
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['admin'],
      } as any;

      await controller.respondToConsent(req, 'consent-1', {
        response: 'granted',
      } as any);

      expect(mockParentsService.respondToConsent).toHaveBeenCalledWith(
        'tenant-1',
        'consent-1',
        'granted',
        undefined,
      );
    });

    it('throws (and does not respond) when the consent is not found — BOLA guard', async () => {
      mockParentsService.respondToConsent.mockClear(); // spec has no global clear
      mockPrisma.parental_consents.findFirst.mockResolvedValue(null);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await expect(
        controller.respondToConsent(req, 'missing', {
          response: 'granted',
        } as any),
      ).rejects.toThrow();
      expect(mockParentsService.respondToConsent).not.toHaveBeenCalled();
    });
  });

  describe('getConsentRecords', () => {
    it('should call parentsService.getConsentRecords', async () => {
      mockParentsService.getConsentRecords.mockResolvedValue([]);
      // Admin bypass now reads the tenant-scoped req.userRoles attached by
      // RolesGuard, NOT an unscoped user_roles query (IDOR fix).
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['admin'],
      } as any;

      await controller.getConsentRecords(req, 'parent-1');

      expect(mockParentsService.getConsentRecords).toHaveBeenCalledWith(
        'tenant-1',
        'parent-1',
        undefined,
      );
    });
  });

  describe('grantConsent', () => {
    it('should call parentsService.grantConsent', async () => {
      mockParentsService.grantConsent.mockResolvedValue({ success: true });
      // Admin bypass now reads the tenant-scoped req.userRoles attached by
      // RolesGuard, NOT an unscoped user_roles query (IDOR fix).
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['admin'],
      } as any;

      await controller.grantConsent(req, 'parent-1', {
        studentId: 'student-1',
        consentType: 'medical',
        granted: true,
      } as any);

      expect(mockParentsService.grantConsent).toHaveBeenCalledWith(
        'tenant-1',
        'parent-1',
        'student-1',
        'medical',
        true,
        undefined,
      );
    });
  });

  describe('branch coverage — req.user undefined', () => {
    const reqNoUser = () => ({ userRoles: ['admin'] }) as any;

    it.each([
      ['children', () => controller.getChildren(reqNoUser(), 'parent-1')],
      [
        'linked students',
        () => controller.getLinkedStudents(reqNoUser(), 'parent-1'),
      ],
      [
        'active children',
        () => controller.getActiveChildren(reqNoUser(), 'parent-1'),
      ],
      ['consents', () => controller.getConsents(reqNoUser(), 'parent-1')],
      [
        'consent records',
        () => controller.getConsentRecords(reqNoUser(), 'parent-1'),
      ],
      [
        'grant consent',
        () =>
          controller.grantConsent(reqNoUser(), 'parent-1', {
            studentId: 's1',
            consentType: 'medical',
            granted: true,
          } as any),
      ],
    ])('fails closed for %s', async (_name, action) => {
      await expect(action()).rejects.toThrow('Tenant context required');
    });
  });

  // =========================================================================
  // Branch coverage — validateParentAccess: parent accessing own data (no throw)
  // =========================================================================
  describe('branch coverage — validateParentAccess parent accessing own data', () => {
    it('should allow parent to access their own data', async () => {
      mockParentsService.getParentChildren.mockResolvedValue([
        { id: 'child-1' },
      ]);
      const req = {
        user: { sub: 'parent-1', tenant_id: 'tenant-1' },
        userRoles: ['parent'],
      } as any;

      const result = await controller.getChildren(req, 'parent-1');
      expect(result).toEqual([{ id: 'child-1' }]);
    });
  });

  // =========================================================================
  // Branch coverage — validateParentAccess: no tenant roles attached
  // =========================================================================
  describe('branch coverage — validateParentAccess with no roles', () => {
    it('should throw ForbiddenException when user has no roles and accesses another parent', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      const req = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: [],
      } as any;

      await expect(controller.getChildren(req, 'parent-2')).rejects.toThrow(
        'Your role does not authorize this parent data',
      );
    });
  });

  // =========================================================================
  // Branch coverage — ADMIN_BYPASS_ROLES coverage (normalized, tenant-scoped)
  // =========================================================================
  describe('branch coverage — various admin bypass roles', () => {
    // These are the canonical (normalized) roles RolesGuard attaches to
    // req.userRoles. school_admin normalizes to admin upstream, so the
    // tenant-scoped set never carries the raw alias.
    const adminRoles = ['admin', 'school_admin'];

    for (const role of adminRoles) {
      it(`should allow ${role} to access another parent's data`, async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          { role, organization_id: null },
        ]);
        mockParentsService.getParentChildren.mockResolvedValue([]);
        const req = {
          user: { sub: 'user-1', tenant_id: 'tenant-1' },
          userRoles: [role],
        } as any;

        await controller.getChildren(req, 'parent-2');
        expect(mockParentsService.getParentChildren).toHaveBeenCalledWith(
          'tenant-1',
          'parent-2',
        );
      });
    }

    it.each(['platform_admin', 'owner', 'principal'])(
      'does not flatten %s into the ADMIN capability',
      async (role) => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          { role, organization_id: null },
        ]);
        await expect(
          controller.getChildren(
            {
              user: { sub: 'user-1', tenant_id: 'tenant-1' },
              userRoles: [role],
            } as any,
            'parent-2',
          ),
        ).rejects.toThrow('Your role does not authorize this parent data');
      },
    );
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // A request with no user, or with an empty tenant/actor, must be refused
  // before any service (and so any service_role Prisma query) runs.
  async function expectRefusedWithoutServiceCall(
    invoke: () => unknown,
    refusal: abstract new (...args: never[]) => Error = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    for (const fn of [
      ...Object.values(mockParentsService),
      ...Object.values(mockPrisma).flatMap((model) =>
        typeof model === 'function' ? [model] : Object.values(model),
      ),
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
  }

  it('getChildren — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getChildren({} as any, '00000000-0000-0000-0000-000000000001'),
    );
  });

  it('getChildren — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getChildren(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('getLinkedStudents — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getLinkedStudents(
        {} as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('getLinkedStudents — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getLinkedStudents(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('getActiveChildren — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getActiveChildren(
        {} as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('getActiveChildren — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getActiveChildren(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('getConsents — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getConsents({} as any, '00000000-0000-0000-0000-000000000001'),
    );
  });

  it('getConsents — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getConsents(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('respondToConsent — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.respondToConsent(
        {} as any,
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('respondToConsent — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.respondToConsent(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('getConsentRecords — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getConsentRecords(
        {} as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('getConsentRecords — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getConsentRecords(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        '00000000-0000-0000-0000-000000000001',
      ),
    );
  });

  it('grantConsent — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.grantConsent(
        {} as any,
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });

  it('grantConsent — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.grantConsent(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        '00000000-0000-0000-0000-000000000001',
        {} as any,
      ),
    );
  });
});
