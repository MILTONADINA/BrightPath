import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ParentsConsentsController } from './parents-consents.controller';
import { ParentsService } from './parents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ParentsConsentsController', () => {
  let controller: ParentsConsentsController;
  let parents: Record<string, jest.Mock>;
  let prisma: {
    $queryRaw: jest.Mock;
    user_roles: { findMany: jest.Mock };
    parental_consents: { findFirst: jest.Mock };
  };

  const req = (
    sub = 'user-1',
    roles: string[] = ['parent'],
    tenant_id = 'tenant-1',
  ) => {
    prisma.user_roles.findMany.mockResolvedValue(
      roles.map((role) => ({ role, organization_id: null })),
    );
    return { user: { sub, tenant_id }, userRoles: roles } as any;
  };

  beforeEach(async () => {
    parents = {
      getParentalConsents: jest.fn(),
      respondToConsent: jest.fn(),
      getConsentRecords: jest.fn(),
      grantConsent: jest.fn(),
    };
    prisma = {
      $queryRaw: jest.fn(),
      user_roles: { findMany: jest.fn() },
      parental_consents: { findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ParentsConsentsController],
      providers: [
        { provide: ParentsService, useValue: parents },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ParentsConsentsController);
  });

  describe('getConsents', () => {
    it('allows when user has admin role', async () => {
      parents.getParentalConsents.mockResolvedValue([{ id: 'c1' }]);
      const result = await controller.getConsents(
        req('user-1', ['admin']),
        'parent-2',
      );
      expect(result).toEqual([{ id: 'c1' }]);
      expect(parents.getParentalConsents).toHaveBeenCalledWith(
        'tenant-1',
        'parent-2',
        undefined,
      );
    });

    it('allows when parent accesses their own data', async () => {
      parents.getParentalConsents.mockResolvedValue([]);
      await controller.getConsents(req('parent-1', ['parent']), 'parent-1');
      expect(parents.getParentalConsents).toHaveBeenCalled();
    });

    it("rejects parent accessing another parent's data", async () => {
      await expect(
        controller.getConsents(req('parent-1', ['parent']), 'parent-2'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('fails closed when authenticated identity is missing', async () => {
      await expect(
        controller.getConsents({ userRoles: ['admin'] } as any, 'parent-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(parents.getParentalConsents).not.toHaveBeenCalled();
    });

    // REGRESSION (R4-21): the admin bypass must read the tenant-scoped
    // req.userRoles, not an unscoped user_roles query. A caller who is admin
    // in ANOTHER tenant has userRoles=['parent'] here, so even if a stray
    // $queryRaw would have returned 'admin' the own-data check must hold.
    it("IDOR: admin role in ANOTHER tenant does NOT bypass another parent's consents", async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]); // cross-tenant
      await expect(
        controller.getConsents(req('parent-1', ['parent']), 'parent-2'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(parents.getParentalConsents).not.toHaveBeenCalled();
    });
  });

  describe('respondToConsent', () => {
    it('forwards consent response when parent owns the consent', async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'user-1',
        students: { organization_id: 'org-1' },
      });
      parents.respondToConsent.mockResolvedValue({
        id: 'c1',
        response: 'granted',
      });
      const result = await controller.respondToConsent(
        req('user-1', ['parent']),
        'consent-1',
        { response: 'granted' } as any,
      );
      expect(prisma.parental_consents.findFirst).toHaveBeenCalledWith({
        where: { id: 'consent-1', tenant_id: 'tenant-1' },
        select: {
          parent_id: true,
          students: { select: { organization_id: true } },
        },
      });
      expect(parents.respondToConsent).toHaveBeenCalledWith(
        'tenant-1',
        'consent-1',
        'granted',
        undefined,
      );
      expect(result).toEqual({ id: 'c1', response: 'granted' });
    });

    it('fails closed when tenant_id is missing', async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'u1',
        students: { organization_id: 'org-1' },
      });
      await expect(
        controller.respondToConsent(
          { user: { sub: 'u1' }, userRoles: ['parent'] } as any,
          'c1',
          { response: 'granted' } as any,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(parents.respondToConsent).not.toHaveBeenCalled();
    });

    it('rejects when consent does not exist', async () => {
      prisma.parental_consents.findFirst.mockResolvedValue(null);
      await expect(
        controller.respondToConsent(req(), 'consent-1', {
          response: 'granted',
        } as any),
      ).rejects.toThrow(NotFoundException);
      expect(parents.respondToConsent).not.toHaveBeenCalled();
    });

    it("rejects a parent responding to another parent's consent", async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'parent-2',
        students: { organization_id: 'org-1' },
      });
      await expect(
        controller.respondToConsent(req('parent-1', ['parent']), 'consent-1', {
          response: 'granted',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(parents.respondToConsent).not.toHaveBeenCalled();
    });

    it('rejects when consent has no owner (fail-closed null parent_id)', async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: null,
        students: { organization_id: 'org-1' },
      });
      await expect(
        controller.respondToConsent(req('parent-1', ['parent']), 'consent-1', {
          response: 'granted',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it("allows an admin to respond to any parent's consent", async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'parent-2',
        students: { organization_id: 'org-1' },
      });
      parents.respondToConsent.mockResolvedValue({ id: 'c1' });
      const result = await controller.respondToConsent(
        req('user-x', ['admin']),
        'consent-1',
        { response: 'denied' } as any,
      );
      expect(result).toEqual({ id: 'c1' });
      expect(parents.respondToConsent).toHaveBeenCalledWith(
        'tenant-1',
        'consent-1',
        'denied',
        undefined,
      );
    });

    // REGRESSION (R4-21): cross-tenant admin must NOT respond to a foreign
    // consent owned by another parent in the current tenant.
    it("IDOR: cross-tenant admin cannot respond to another parent's consent", async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'parent-2',
        students: { organization_id: 'org-1' },
      });
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]); // cross-tenant
      await expect(
        controller.respondToConsent(req('parent-1', ['parent']), 'consent-1', {
          response: 'granted',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(parents.respondToConsent).not.toHaveBeenCalled();
    });
  });

  describe('getConsentRecords', () => {
    it("rejects when parent accesses another parent's records", async () => {
      await expect(
        controller.getConsentRecords(req('parent-1', ['parent']), 'parent-2'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns records when access is permitted', async () => {
      parents.getConsentRecords.mockResolvedValue([{ id: 'r1' }]);
      const r = await controller.getConsentRecords(
        req('user-1', ['admin']),
        'parent-1',
      );
      expect(r).toEqual([{ id: 'r1' }]);
    });

    // REGRESSION (R4-21)
    it("IDOR: cross-tenant admin cannot read another parent's consent records", async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]); // cross-tenant
      await expect(
        controller.getConsentRecords(req('parent-1', ['parent']), 'parent-2'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(parents.getConsentRecords).not.toHaveBeenCalled();
    });
  });

  describe('grantConsent', () => {
    it('forwards full payload to service', async () => {
      parents.grantConsent.mockResolvedValue({ granted: true });
      await controller.grantConsent(req('user-1', ['admin']), 'parent-1', {
        studentId: 'student-1',
        consentType: 'media_release',
        granted: true,
      } as any);
      expect(parents.grantConsent).toHaveBeenCalledWith(
        'tenant-1',
        'parent-1',
        'student-1',
        'media_release',
        true,
        undefined,
      );
    });

    it('rejects when parent attempts to grant for another parent', async () => {
      await expect(
        controller.grantConsent(req('parent-1', ['parent']), 'parent-2', {
          studentId: 's1',
          consentType: 'x',
          granted: true,
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    // REGRESSION (R4-21)
    it('IDOR: cross-tenant admin cannot grant consent for another parent', async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]); // cross-tenant
      await expect(
        controller.grantConsent(req('parent-1', ['parent']), 'parent-2', {
          studentId: 's1',
          consentType: 'x',
          granted: true,
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(parents.grantConsent).not.toHaveBeenCalled();
    });
  });

  describe('accepted administrative capability', () => {
    it.each(['admin', 'school_admin'])(
      "allows %s to access another parent's data",
      async (role) => {
        parents.getParentalConsents.mockResolvedValue([]);
        await expect(
          controller.getConsents(req('user-x', [role]), 'parent-z'),
        ).resolves.toBeDefined();
      },
    );

    it.each(['platform_admin', 'owner', 'principal'])(
      "does not reinterpret %s as the route's ADMIN capability",
      async (role) => {
        await expect(
          controller.getConsents(req('user-x', [role]), 'parent-z'),
        ).rejects.toThrow(ForbiddenException);
      },
    );

    it('forwards only the organizations carried by accepted ADMIN rows', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]);
      parents.getParentalConsents.mockResolvedValue([]);

      await controller.getConsents(
        { user: { sub: 'admin-a', tenant_id: 'tenant-1' } } as any,
        'parent-z',
      );

      expect(parents.getParentalConsents).toHaveBeenCalledWith(
        'tenant-1',
        'parent-z',
        ['school-a'],
      );
    });

    it("rejects an unprivileged role accessing another parent's data", async () => {
      await expect(
        controller.getConsents(req('user-x', ['student']), 'parent-z'),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
