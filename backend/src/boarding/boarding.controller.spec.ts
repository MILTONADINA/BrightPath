import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { BoardingController } from './boarding.controller';
import { BoardingService } from './boarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingController', () => {
  let controller: BoardingController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };

  const mockBoardingService = {
    createDormitory: jest.fn(),
    findAllDormitories: jest.fn(),
    findDormitoryById: jest.fn(),
    updateDormitory: jest.fn(),
    deleteDormitory: jest.fn(),
  };

  // organization_id is resolved server-side from the caller's tenant when the
  // client omits it (resolveTenantOrganizationId → organizations.findFirst).
  const mockPrisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: 'org-1' }]),
    },
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
      organizationScope: schoolAScope,
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingController],
      providers: [
        { provide: BoardingService, useValue: mockBoardingService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BoardingController>(BoardingController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== DORMITORIES ==========
  describe('createDormitory', () => {
    it('should call service with tenant_id + server-resolved organization_id', async () => {
      const data = { name: 'Uhuru Hall', capacity: 200 } as any;
      await controller.createDormitory(data, mockReq());
      expect(mockBoardingService.createDormitory).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Uhuru Hall',
          capacity: 200,
          organization_id: 'org-1',
          tenant_id: 'tenant-1',
        }),
        'user-1',
        schoolAScope,
      );
    });

    it('should use a client-supplied organization_id when present', async () => {
      const data = { name: 'Uhuru Hall', organization_id: 'org-x' } as any;
      await controller.createDormitory(data, mockReq());
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(mockBoardingService.createDormitory).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: 'org-x' }),
        'user-1',
        schoolAScope,
      );
    });

    it('should throw BadRequestException when tenant_id is empty', async () => {
      const req = {
        user: { tenant_id: '', sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(controller.createDormitory({} as any, req)).rejects.toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findAllDormitories', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllDormitories(mockReq(), 'male', 'true');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: 'male', isActive: true },
        schoolAScope,
      );
    });

    it('should parse isActive=false correctly', () => {
      controller.findAllDormitories(mockReq(), undefined, 'false');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: false },
        schoolAScope,
      );
    });

    it('should pass undefined isActive when not true/false', () => {
      controller.findAllDormitories(mockReq());
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: undefined },
        schoolAScope,
      );
    });
  });

  describe('findDormitory', () => {
    it('should call service with id and tenant_id', () => {
      controller.findDormitory('d1', mockReq());
      expect(mockBoardingService.findDormitoryById).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
        schoolAScope,
      );
    });
  });

  describe('updateDormitory', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { name: 'Updated Hall' } as any;
      controller.updateDormitory('d1', data, mockReq());
      expect(mockBoardingService.updateDormitory).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
        expect.anything(),
        schoolAScope,
      );
    });
  });

  describe('deleteDormitory', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteDormitory('d1', mockReq());
      expect(mockBoardingService.deleteDormitory).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
        schoolAScope,
      );
    });
  });

  // ========== Branch coverage ==========
  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () =>
      ({
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      }) as unknown as Request;

    it('createDormitory with missing tenant_id should throw', async () => {
      await expect(
        controller.createDormitory({} as any, reqNoTenant()),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('findAllDormitories with missing tenant_id', async () => {
      await expect(
        (async () => controller.findAllDormitories(reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('findAllDormitories with isActive=true', () => {
      controller.findAllDormitories(mockReq(), undefined, 'true');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: true },
        schoolAScope,
      );
    });
    it('findAllDormitories with isActive=false', () => {
      controller.findAllDormitories(mockReq(), undefined, 'false');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: false },
        schoolAScope,
      );
    });
    it('findDormitory with missing tenant_id', async () => {
      await expect(
        (async () => controller.findDormitory('d1', reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('updateDormitory with missing tenant_id', async () => {
      await expect(
        (async () =>
          controller.updateDormitory('d1', {} as never, reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('deleteDormitory with missing tenant_id', async () => {
      await expect(
        (async () => controller.deleteDormitory('d1', reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('null/empty user branch coverage', () => {
    // A request with no user, or with an empty tenant/actor, must be refused
    // before any service (and so any service_role Prisma query) runs.
    async function expectRefusedWithoutServiceCall(
      invoke: () => unknown,
      refusal:
        | typeof ForbiddenException
        | typeof UnauthorizedException = ForbiddenException,
    ): Promise<void> {
      await expect((async () => invoke())()).rejects.toThrow(refusal);
      for (const fn of [
        ...Object.values(mockBoardingService),
        ...Object.values(mockPrisma).flatMap((model) => Object.values(model)),
      ]) {
        expect(fn).not.toHaveBeenCalled();
      }
    }

    it('createDormitory — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createDormitory({} as any, {} as any),
      );
    });
    it('createDormitory — empty user object', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createDormitory({} as any, { user: {} } as any),
      );
    });
    it('findAllDormitories — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findAllDormitories({} as any),
      );
    });
    it('findDormitory — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findDormitory('d1', {} as any),
      );
    });
    it('updateDormitory — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateDormitory('d1', {} as any, {} as any),
      );
    });
    it('deleteDormitory — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteDormitory('d1', {} as any),
      );
    });
  });
});
