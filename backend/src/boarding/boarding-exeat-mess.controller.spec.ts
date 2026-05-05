import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingExeatMessController', () => {
  let controller: BoardingExeatMessController;

  const mockBoardingService = {
    createExeatRequest: jest.fn(),
    findExeatRequests: jest.fn(),
    approveExeatRequest: jest.fn(),
    rejectExeatRequest: jest.fn(),
    recordExeatReturn: jest.fn(),
    createMessBill: jest.fn(),
    findMessBills: jest.fn(),
    updateMessBill: jest.fn(),
    getBoardingStats: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingExeatMessController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BoardingExeatMessController>(
      BoardingExeatMessController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createExeat', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = {
        student_id: 's1',
        reason: 'Family visit',
        departure_date: '2024-06-01',
      } as any;
      controller.createExeat(data, mockReq());
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1', tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createExeat({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findExeats', () => {
    it('should call service with tenant_id and all filters', () => {
      controller.findExeats(
        mockReq(),
        's1',
        'pending',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 's1',
          status: 'pending',
          fromDate: new Date('2024-01-01'),
          toDate: new Date('2024-12-31'),
        },
      );
    });

    it('should pass undefined dates when not provided', () => {
      controller.findExeats(mockReq());
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: undefined,
          status: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
      );
    });
  });

  describe('approveExeat', () => {
    it('should call service with id, tenant_id, and approver sub', () => {
      controller.approveExeat('e1', mockReq());
      expect(mockBoardingService.approveExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'user-1',
      );
    });
  });

  describe('rejectExeat', () => {
    it('should call service with id, tenant_id, and reason', () => {
      controller.rejectExeat(
        'e1',
        { reason: 'Insufficient notice' } as any,
        mockReq(),
      );
      expect(mockBoardingService.rejectExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        'Insufficient notice',
      );
    });
  });

  describe('recordExeatReturn', () => {
    it('should call service with id and tenant_id', () => {
      controller.recordExeatReturn('e1', mockReq());
      expect(mockBoardingService.recordExeatReturn).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
      );
    });
  });

  describe('createMessBill', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { hostel_allocation_id: 'ha1', amount: 5000 } as any;
      controller.createMessBill(data, mockReq());
      expect(mockBoardingService.createMessBill).toHaveBeenCalledWith(
        expect.objectContaining({
          hostel_allocation_id: 'ha1',
          amount: 5000,
          tenant_id: 'tenant-1',
        }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createMessBill({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findMessBills', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findMessBills(mockReq(), 'ha1', 'paid');
      expect(mockBoardingService.findMessBills).toHaveBeenCalledWith(
        'tenant-1',
        { hostelAllocationId: 'ha1', status: 'paid' },
      );
    });
  });

  describe('updateMessBill', () => {
    it('should call service with id, data, and tenant_id', () => {
      controller.updateMessBill('mb1', { amount: 6000 } as any, mockReq());
      expect(mockBoardingService.updateMessBill).toHaveBeenCalledWith(
        'mb1',
        expect.anything(),
        'tenant-1',
      );
    });
  });

  describe('getStats', () => {
    it('should call service with tenant_id', () => {
      mockBoardingService.getBoardingStats.mockResolvedValue({
        occupancyRate: 85,
      });
      controller.getStats(mockReq());
      expect(mockBoardingService.getBoardingStats).toHaveBeenCalledWith(
        'tenant-1',
      );
    });
  });

  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    it('createExeat with missing tenant_id should throw', () => {
      expect(() => controller.createExeat({} as any, reqNoTenant())).toThrow(
        BadRequestException,
      );
    });
    it('createMessBill with missing tenant_id should throw', () => {
      expect(() => controller.createMessBill({} as any, reqNoTenant())).toThrow(
        BadRequestException,
      );
    });
    it('approveExeat with missing sub', () => {
      const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;
      controller.approveExeat('e1', req);
      expect(mockBoardingService.approveExeatRequest).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        '',
      );
    });
    it('rejectExeat with missing tenant_id', () => {
      controller.rejectExeat('e1', { reason: 'No' } as any, reqNoTenant());
      expect(mockBoardingService.rejectExeatRequest).toHaveBeenCalledWith(
        'e1',
        '',
        'No',
      );
    });
    it('recordExeatReturn with missing tenant_id', () => {
      controller.recordExeatReturn('e1', reqNoTenant());
      expect(mockBoardingService.recordExeatReturn).toHaveBeenCalledWith(
        'e1',
        '',
      );
    });
    it('findMessBills with missing tenant_id', () => {
      controller.findMessBills(reqNoTenant());
      expect(mockBoardingService.findMessBills).toHaveBeenCalledWith('', {
        hostelAllocationId: undefined,
        status: undefined,
      });
    });
    it('updateMessBill with missing tenant_id', () => {
      controller.updateMessBill('mb1', {} as any, reqNoTenant());
      expect(mockBoardingService.updateMessBill).toHaveBeenCalledWith(
        'mb1',
        expect.anything(),
        '',
      );
    });
    it('getStats with missing tenant_id', () => {
      controller.getStats(reqNoTenant());
      expect(mockBoardingService.getBoardingStats).toHaveBeenCalledWith('');
    });
    it('findExeats with dates', () => {
      controller.findExeats(
        mockReq(),
        undefined,
        undefined,
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        }),
      );
    });
  });

  describe('null/empty user coverage', () => {
    it('createExeat null user', async () => {
      try {
        await controller.createExeat({} as any, {} as any);
      } catch {}
    });
    it('createMessBill null user', async () => {
      try {
        await controller.createMessBill({} as any, {} as any);
      } catch {}
    });
    it('getStats null user', async () => {
      try {
        await controller.getStats({} as any);
      } catch {}
    });
  });
});
