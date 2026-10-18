import { CreateFeeStructureDto } from './financial-fee-structures.dto';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinancialFeeStructuresController } from './financial-fee-structures.controller';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('FinancialFeeStructuresController', () => {
  let controller: FinancialFeeStructuresController;

  const mockFinancialService = {
    createFeeStructure: jest.fn(),
    findAllFeeStructures: jest.fn(),
    updateFeeStructure: jest.fn(),
    deleteFeeStructure: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancialFeeStructuresController],
      providers: [
        {
          provide: FinancialService,
          useValue: mockFinancialService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<FinancialFeeStructuresController>(
      FinancialFeeStructuresController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // sub = the auth USER id; tenant_id = the caller's tenant. The service
  // writes its first arg verbatim as fee_structures.tenant_id (FKs tenants),
  // so every handler MUST forward tenant_id, never sub.
  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const TENANT_ID = '22222222-2222-4222-8222-222222222222';
  const SCHOOL_SCOPE = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const req: any = {
    user: { sub: USER_ID, tenant_id: TENANT_ID },
    organizationScope: SCHOOL_SCOPE,
  };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createFeeStructure', () => {
    it('should delegate to service with the tenant id (not the user sub)', async () => {
      mockFinancialService.createFeeStructure.mockResolvedValue({ id: 'fs1' });
      const result = await controller.createFeeStructure(req, {
        name: 'Tuition',
        amount: 5000,
      } as any);
      expect(mockFinancialService.createFeeStructure).toHaveBeenCalledWith(
        TENANT_ID,
        expect.any(Object),
        SCHOOL_SCOPE,
      );
      // Regression: must NOT pass the user id as the tenant (P2003 FK 500).
      expect(mockFinancialService.createFeeStructure).not.toHaveBeenCalledWith(
        USER_ID,
        expect.anything(),
      );
      expect(result).toEqual({ id: 'fs1' });
    });

    it('should fail closed with empty tenant when tenant_id is absent', async () => {
      mockFinancialService.createFeeStructure.mockResolvedValue({});
      const reqNoTenant = { user: { sub: USER_ID } } as any;
      await expect(async () =>
        controller.createFeeStructure(
          reqNoTenant,
          Object.assign(new CreateFeeStructureDto(), {
            name: 'Tuition',
            amount: 5000,
          }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockFinancialService.createFeeStructure).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when user.sub is undefined', () => {
      const reqNoSub = { user: {} } as any;
      expect(() =>
        controller.createFeeStructure(reqNoSub, {
          name: 'Fee',
          amount: 100,
        } as any),
      ).toThrow('User not found');
    });

    it('should throw when user is undefined', () => {
      const reqNoUser = {} as any;
      expect(() =>
        controller.createFeeStructure(reqNoUser, {
          name: 'Fee',
          amount: 100,
        } as any),
      ).toThrow();
    });
  });

  describe('findAllFeeStructures', () => {
    it('should list fee structures scoped to the tenant (not the user sub)', async () => {
      mockFinancialService.findAllFeeStructures.mockResolvedValue([]);
      await controller.findAllFeeStructures(req);
      expect(mockFinancialService.findAllFeeStructures).toHaveBeenCalledWith(
        TENANT_ID,
        SCHOOL_SCOPE,
      );
      expect(
        mockFinancialService.findAllFeeStructures,
      ).not.toHaveBeenCalledWith(USER_ID);
    });

    it('should throw NotFoundException when user.sub is undefined', () => {
      const reqNoSub = { user: {} } as any;
      expect(() => controller.findAllFeeStructures(reqNoSub)).toThrow(
        'User not found',
      );
    });
  });

  describe('updateFeeStructure', () => {
    it('should delegate to service with the tenant id (not the user sub)', async () => {
      mockFinancialService.updateFeeStructure.mockResolvedValue({ id: 'fs1' });
      await controller.updateFeeStructure(req, 'fs1', {
        name: 'Updated',
      } as any);
      expect(mockFinancialService.updateFeeStructure).toHaveBeenCalledWith(
        TENANT_ID,
        'fs1',
        expect.any(Object),
        SCHOOL_SCOPE,
      );
      expect(mockFinancialService.updateFeeStructure).not.toHaveBeenCalledWith(
        USER_ID,
        'fs1',
        expect.anything(),
      );
    });
  });

  describe('deleteFeeStructure', () => {
    it('should delegate to service with the tenant id (not the user sub)', async () => {
      mockFinancialService.deleteFeeStructure.mockResolvedValue({});
      await controller.deleteFeeStructure(req, 'fs1');
      expect(mockFinancialService.deleteFeeStructure).toHaveBeenCalledWith(
        TENANT_ID,
        'fs1',
        SCHOOL_SCOPE,
      );
      expect(mockFinancialService.deleteFeeStructure).not.toHaveBeenCalledWith(
        USER_ID,
        'fs1',
      );
    });
  });
});
