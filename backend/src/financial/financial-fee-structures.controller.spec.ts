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

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createFeeStructure', () => {
    it('should delegate to service', async () => {
      mockFinancialService.createFeeStructure.mockResolvedValue({ id: 'fs1' });
      const result = await controller.createFeeStructure(req, {
        name: 'Tuition',
        amount: 5000,
      } as any);
      expect(mockFinancialService.createFeeStructure).toHaveBeenCalledWith(
        'u1',
        expect.any(Object),
      );
      expect(result).toEqual({ id: 'fs1' });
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
    it('should list fee structures', async () => {
      mockFinancialService.findAllFeeStructures.mockResolvedValue([]);
      await controller.findAllFeeStructures(req);
      expect(mockFinancialService.findAllFeeStructures).toHaveBeenCalledWith(
        'u1',
      );
    });

    it('should throw NotFoundException when user.sub is undefined', () => {
      const reqNoSub = { user: {} } as any;
      expect(() => controller.findAllFeeStructures(reqNoSub)).toThrow(
        'User not found',
      );
    });
  });

  describe('updateFeeStructure', () => {
    it('should delegate to service', async () => {
      mockFinancialService.updateFeeStructure.mockResolvedValue({ id: 'fs1' });
      await controller.updateFeeStructure(req, 'fs1', {
        name: 'Updated',
      } as any);
      expect(mockFinancialService.updateFeeStructure).toHaveBeenCalledWith(
        'u1',
        'fs1',
        expect.any(Object),
      );
    });
  });

  describe('deleteFeeStructure', () => {
    it('should delegate to service', async () => {
      mockFinancialService.deleteFeeStructure.mockResolvedValue({});
      await controller.deleteFeeStructure(req, 'fs1');
      expect(mockFinancialService.deleteFeeStructure).toHaveBeenCalledWith(
        'u1',
        'fs1',
      );
    });
  });
});
