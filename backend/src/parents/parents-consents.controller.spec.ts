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
    parental_consents: { findFirst: jest.Mock };
  };

  const req = (sub = 'user-1', tenant_id = 'tenant-1') =>
    ({ user: { sub, tenant_id } }) as any;

  beforeEach(async () => {
    parents = {
      getParentalConsents: jest.fn(),
      respondToConsent: jest.fn(),
      getConsentRecords: jest.fn(),
      grantConsent: jest.fn(),
    };
    prisma = {
      $queryRaw: jest.fn(),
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
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      parents.getParentalConsents.mockResolvedValue([{ id: 'c1' }]);
      const result = await controller.getConsents(req('user-1'), 'parent-2');
      expect(result).toEqual([{ id: 'c1' }]);
      expect(parents.getParentalConsents).toHaveBeenCalledWith(
        'tenant-1',
        'parent-2',
      );
    });

    it('allows when parent accesses their own data', async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      parents.getParentalConsents.mockResolvedValue([]);
      await controller.getConsents(req('parent-1'), 'parent-1');
      expect(parents.getParentalConsents).toHaveBeenCalled();
    });

    it("rejects parent accessing another parent's data", async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      await expect(
        controller.getConsents(req('parent-1'), 'parent-2'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('falls back to empty sub when user is missing', async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      parents.getParentalConsents.mockResolvedValue([]);
      await controller.getConsents({} as any, 'parent-1');
      expect(parents.getParentalConsents).toHaveBeenCalledWith('', 'parent-1');
    });
  });

  describe('respondToConsent', () => {
    it('forwards consent response when parent owns the consent', async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'user-1',
      });
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      parents.respondToConsent.mockResolvedValue({
        id: 'c1',
        response: 'granted',
      });
      const result = await controller.respondToConsent(req(), 'consent-1', {
        response: 'granted',
      } as any);
      expect(prisma.parental_consents.findFirst).toHaveBeenCalledWith({
        where: { id: 'consent-1', tenant_id: 'tenant-1' },
        select: { parent_id: true },
      });
      expect(parents.respondToConsent).toHaveBeenCalledWith(
        'tenant-1',
        'consent-1',
        'granted',
      );
      expect(result).toEqual({ id: 'c1', response: 'granted' });
    });

    it('falls back to empty tenant_id when missing', async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'u1',
      });
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      parents.respondToConsent.mockResolvedValue({});
      await controller.respondToConsent({ user: { sub: 'u1' } } as any, 'c1', {
        response: 'granted',
      } as any);
      expect(parents.respondToConsent).toHaveBeenCalledWith(
        '',
        'c1',
        'granted',
      );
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
      });
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      await expect(
        controller.respondToConsent(req('parent-1'), 'consent-1', {
          response: 'granted',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(parents.respondToConsent).not.toHaveBeenCalled();
    });

    it('rejects when consent has no owner (fail-closed null parent_id)', async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: null,
      });
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      await expect(
        controller.respondToConsent(req('parent-1'), 'consent-1', {
          response: 'granted',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it("allows an admin to respond to any parent's consent", async () => {
      prisma.parental_consents.findFirst.mockResolvedValue({
        parent_id: 'parent-2',
      });
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      parents.respondToConsent.mockResolvedValue({ id: 'c1' });
      const result = await controller.respondToConsent(
        req('user-x'),
        'consent-1',
        { response: 'denied' } as any,
      );
      expect(result).toEqual({ id: 'c1' });
      expect(parents.respondToConsent).toHaveBeenCalledWith(
        'tenant-1',
        'consent-1',
        'denied',
      );
    });
  });

  describe('getConsentRecords', () => {
    it("rejects when parent accesses another parent's records", async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      await expect(
        controller.getConsentRecords(req('parent-1'), 'parent-2'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns records when access is permitted', async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      parents.getConsentRecords.mockResolvedValue([{ id: 'r1' }]);
      const r = await controller.getConsentRecords(req(), 'parent-1');
      expect(r).toEqual([{ id: 'r1' }]);
    });
  });

  describe('grantConsent', () => {
    it('forwards full payload to service', async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      parents.grantConsent.mockResolvedValue({ granted: true });
      await controller.grantConsent(req(), 'parent-1', {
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
      );
    });

    it('rejects when parent attempts to grant for another parent', async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      await expect(
        controller.grantConsent(req('parent-1'), 'parent-2', {
          studentId: 's1',
          consentType: 'x',
          granted: true,
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('admin bypass roles', () => {
    it.each(['platform_admin', 'owner', 'admin', 'school_admin', 'principal'])(
      "allows %s to access another parent's data",
      async (role) => {
        prisma.$queryRaw.mockResolvedValue([{ role }]);
        parents.getParentalConsents.mockResolvedValue([]);
        await expect(
          controller.getConsents(req('user-x'), 'parent-z'),
        ).resolves.toBeDefined();
      },
    );

    it("rejects an unprivileged role accessing another parent's data", async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'student' }]);
      await expect(
        controller.getConsents(req('user-x'), 'parent-z'),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
