import { Test, TestingModule } from '@nestjs/testing';
import { ParentsController } from './parents.controller';
import { ParentsService } from './parents.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ParentsController', () => {
  let controller: ParentsController;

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
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ParentsController],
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

    controller = module.get<ParentsController>(ParentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getChildren', () => {
    it('should call parentsService.getParentChildren after access validation', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      mockParentsService.getParentChildren.mockResolvedValue([{ id: 'child-1' }]);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      const result = await controller.getChildren(req, 'parent-1');

      expect(result).toEqual([{ id: 'child-1' }]);
      expect(mockParentsService.getParentChildren).toHaveBeenCalledWith('tenant-1', 'parent-1');
    });

    it('should throw ForbiddenException when non-admin parent accesses another parent data', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await expect(controller.getChildren(req, 'other-parent')).rejects.toThrow('Parents can only access their own data');
    });

    it('should allow parent to access their own data', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'parent' }]);
      mockParentsService.getParentChildren.mockResolvedValue([]);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      const result = await controller.getChildren(req, 'user-1');

      expect(result).toEqual([]);
    });
  });

  describe('getLinkedStudents', () => {
    it('should call parentsService.getParentLinkedStudents', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      mockParentsService.getParentLinkedStudents.mockResolvedValue([]);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await controller.getLinkedStudents(req, 'parent-1');

      expect(mockParentsService.getParentLinkedStudents).toHaveBeenCalledWith('tenant-1', 'parent-1');
    });
  });

  describe('getActiveChildren', () => {
    it('should call parentsService.getParentChildrenActive', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      mockParentsService.getParentChildrenActive.mockResolvedValue([]);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await controller.getActiveChildren(req, 'parent-1');

      expect(mockParentsService.getParentChildrenActive).toHaveBeenCalledWith('tenant-1', 'parent-1');
    });
  });

  describe('getConsents', () => {
    it('should call parentsService.getParentalConsents', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      mockParentsService.getParentalConsents.mockResolvedValue([]);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await controller.getConsents(req, 'parent-1');

      expect(mockParentsService.getParentalConsents).toHaveBeenCalledWith('tenant-1', 'parent-1');
    });
  });

  describe('respondToConsent', () => {
    it('should call parentsService.respondToConsent', async () => {
      mockParentsService.respondToConsent.mockResolvedValue({ success: true });
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await controller.respondToConsent(req, 'consent-1', { response: 'granted' } as any);

      expect(mockParentsService.respondToConsent).toHaveBeenCalledWith('tenant-1', 'consent-1', 'granted');
    });
  });

  describe('getConsentRecords', () => {
    it('should call parentsService.getConsentRecords', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      mockParentsService.getConsentRecords.mockResolvedValue([]);
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await controller.getConsentRecords(req, 'parent-1');

      expect(mockParentsService.getConsentRecords).toHaveBeenCalledWith('tenant-1', 'parent-1');
    });
  });

  describe('grantConsent', () => {
    it('should call parentsService.grantConsent', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ role: 'admin' }]);
      mockParentsService.grantConsent.mockResolvedValue({ success: true });
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

      await controller.grantConsent(req, 'parent-1', {
        studentId: 'student-1',
        consentType: 'medical',
        granted: true,
      } as any);

      expect(mockParentsService.grantConsent).toHaveBeenCalledWith('tenant-1', 'parent-1', 'student-1', 'medical', true);
    });
  });
});
