import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { BoardingController } from './boarding.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingController', () => {
  let controller: BoardingController;

  const mockBoardingService = {
    createDormitory: jest.fn(),
    findAllDormitories: jest.fn(),
    findDormitoryById: jest.fn(),
    updateDormitory: jest.fn(),
    deleteDormitory: jest.fn(),
    createRoom: jest.fn(),
    findAllRooms: jest.fn(),
    updateRoom: jest.fn(),
    deleteRoom: jest.fn(),
    allocateBed: jest.fn(),
    endBedAllocation: jest.fn(),
    findBedAllocations: jest.fn(),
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

  const mockReq = (overrides: Partial<{ tenant_id: string; sub: string }> = {}) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingController],
      providers: [
        { provide: BoardingService, useValue: mockBoardingService },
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
    it('should call service with tenant_id merged into data', () => {
      const data = { name: 'Uhuru Hall', capacity: 200 } as any;
      controller.createDormitory(data, mockReq());
      expect(mockBoardingService.createDormitory).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Uhuru Hall', capacity: 200, tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createDormitory({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findAllDormitories', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllDormitories(mockReq(), 'male', 'true');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith('tenant-1', {
        type: 'male',
        isActive: true,
      });
    });

    it('should parse isActive=false correctly', () => {
      controller.findAllDormitories(mockReq(), undefined, 'false');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith('tenant-1', {
        type: undefined,
        isActive: false,
      });
    });

    it('should pass undefined isActive when not true/false', () => {
      controller.findAllDormitories(mockReq());
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith('tenant-1', {
        type: undefined,
        isActive: undefined,
      });
    });
  });

  describe('findDormitory', () => {
    it('should call service with id and tenant_id', () => {
      controller.findDormitory('d1', mockReq());
      expect(mockBoardingService.findDormitoryById).toHaveBeenCalledWith('d1', 'tenant-1');
    });
  });

  describe('updateDormitory', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { name: 'Updated Hall' } as any;
      controller.updateDormitory('d1', data, mockReq());
      expect(mockBoardingService.updateDormitory).toHaveBeenCalledWith('d1', 'tenant-1', expect.anything());
    });
  });

  describe('deleteDormitory', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteDormitory('d1', mockReq());
      expect(mockBoardingService.deleteDormitory).toHaveBeenCalledWith('d1', 'tenant-1');
    });
  });

  // ========== ROOMS ==========
  describe('createRoom', () => {
    it('should call service with tenantId and data', () => {
      const data = { dormitory_id: 'd1', room_number: '101', capacity: 4 } as any;
      controller.createRoom(data, mockReq());
      expect(mockBoardingService.createRoom).toHaveBeenCalledWith('tenant-1', expect.anything());
    });
  });

  describe('findAllRooms', () => {
    it('should call service with tenant_id and optional dormitoryId', () => {
      controller.findAllRooms(mockReq(), 'd1');
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith('tenant-1', 'd1');
    });

    it('should pass undefined when dormitoryId not provided', () => {
      controller.findAllRooms(mockReq());
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith('tenant-1', undefined);
    });
  });

  describe('updateRoom', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { capacity: 6 } as any;
      controller.updateRoom('r1', data, mockReq());
      expect(mockBoardingService.updateRoom).toHaveBeenCalledWith('r1', 'tenant-1', expect.anything());
    });
  });

  describe('deleteRoom', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRoom('r1', mockReq());
      expect(mockBoardingService.deleteRoom).toHaveBeenCalledWith('r1', 'tenant-1');
    });
  });

  // ========== BED ALLOCATIONS ==========
  describe('allocateBed', () => {
    it('should call service with data including parsed startDate and tenantId', () => {
      const data = { student_id: 's1', room_id: 'r1', bed_number: 'B1', startDate: '2024-01-15' } as any;
      controller.allocateBed(data, mockReq());
      expect(mockBoardingService.allocateBed).toHaveBeenCalledWith({
        ...data,
        startDate: new Date('2024-01-15'),
        tenantId: 'tenant-1',
      });
    });
  });

  describe('endAllocation', () => {
    it('should call service with id, tenant_id, and parsed endDate', () => {
      const data = { endDate: '2024-06-30' } as any;
      controller.endAllocation('a1', data, mockReq());
      expect(mockBoardingService.endBedAllocation).toHaveBeenCalledWith(
        'a1', 'tenant-1', new Date('2024-06-30'),
      );
    });
  });

  describe('findAllocations', () => {
    it('should call service with tenant_id and all filters', () => {
      controller.findAllocations(mockReq(), 'r1', 's1', 'active');
      expect(mockBoardingService.findBedAllocations).toHaveBeenCalledWith('tenant-1', {
        roomId: 'r1',
        studentId: 's1',
        status: 'active',
      });
    });

    it('should pass undefined filters when not provided', () => {
      controller.findAllocations(mockReq());
      expect(mockBoardingService.findBedAllocations).toHaveBeenCalledWith('tenant-1', {
        roomId: undefined,
        studentId: undefined,
        status: undefined,
      });
    });
  });

  // ========== EXEAT REQUESTS ==========
  describe('createExeat', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { student_id: 's1', reason: 'Family visit', departure_date: '2024-06-01' } as any;
      controller.createExeat(data, mockReq());
      expect(mockBoardingService.createExeatRequest).toHaveBeenCalledWith(
        expect.objectContaining({ student_id: 's1', tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createExeat({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findExeats', () => {
    it('should call service with tenant_id and all filters', () => {
      controller.findExeats(mockReq(), 's1', 'pending', '2024-01-01', '2024-12-31');
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith('tenant-1', {
        studentId: 's1',
        status: 'pending',
        fromDate: new Date('2024-01-01'),
        toDate: new Date('2024-12-31'),
      });
    });

    it('should pass undefined dates when not provided', () => {
      controller.findExeats(mockReq());
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith('tenant-1', {
        studentId: undefined,
        status: undefined,
        fromDate: undefined,
        toDate: undefined,
      });
    });
  });

  describe('approveExeat', () => {
    it('should call service with id, tenant_id, and approver sub', () => {
      controller.approveExeat('e1', mockReq());
      expect(mockBoardingService.approveExeatRequest).toHaveBeenCalledWith('e1', 'tenant-1', 'user-1');
    });
  });

  describe('rejectExeat', () => {
    it('should call service with id, tenant_id, and reason', () => {
      const data = { reason: 'Insufficient notice' } as any;
      controller.rejectExeat('e1', data, mockReq());
      expect(mockBoardingService.rejectExeatRequest).toHaveBeenCalledWith('e1', 'tenant-1', 'Insufficient notice');
    });
  });

  describe('recordExeatReturn', () => {
    it('should call service with id and tenant_id', () => {
      controller.recordExeatReturn('e1', mockReq());
      expect(mockBoardingService.recordExeatReturn).toHaveBeenCalledWith('e1', 'tenant-1');
    });
  });

  // ========== MESS BILLS ==========
  describe('createMessBill', () => {
    it('should call service with tenant_id merged into data', () => {
      const data = { hostel_allocation_id: 'ha1', amount: 5000 } as any;
      controller.createMessBill(data, mockReq());
      expect(mockBoardingService.createMessBill).toHaveBeenCalledWith(
        expect.objectContaining({ hostel_allocation_id: 'ha1', amount: 5000, tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createMessBill({} as any, req)).toThrow(BadRequestException);
    });
  });

  describe('findMessBills', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findMessBills(mockReq(), 'ha1', 'paid');
      expect(mockBoardingService.findMessBills).toHaveBeenCalledWith('tenant-1', {
        hostelAllocationId: 'ha1',
        status: 'paid',
      });
    });

    it('should pass undefined filters when not provided', () => {
      controller.findMessBills(mockReq());
      expect(mockBoardingService.findMessBills).toHaveBeenCalledWith('tenant-1', {
        hostelAllocationId: undefined,
        status: undefined,
      });
    });
  });

  describe('updateMessBill', () => {
    it('should call service with id, data, and tenant_id', () => {
      const data = { amount: 6000 } as any;
      controller.updateMessBill('mb1', data, mockReq());
      expect(mockBoardingService.updateMessBill).toHaveBeenCalledWith('mb1', expect.anything(), 'tenant-1');
    });
  });

  // ========== STATS ==========
  describe('getStats', () => {
    it('should call service with tenant_id', () => {
      mockBoardingService.getBoardingStats.mockResolvedValue({ occupancyRate: 85 });
      controller.getStats(mockReq());
      expect(mockBoardingService.getBoardingStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  // ========== Error propagation ==========
  describe('error propagation', () => {
    it('should propagate errors from findDormitoryById', async () => {
      mockBoardingService.findDormitoryById.mockRejectedValue(new Error('Not found'));
      await expect(controller.findDormitory('bad-id', mockReq())).rejects.toThrow('Not found');
    });

    it('should propagate errors from allocateBed', async () => {
      mockBoardingService.allocateBed.mockRejectedValue(new Error('Room at capacity'));
      const data = { student_id: 's1', room_id: 'r1', bed_number: 'B1', startDate: '2024-01-15' } as any;
      await expect(controller.allocateBed(data, mockReq())).rejects.toThrow('Room at capacity');
    });

    it('should propagate errors from approveExeatRequest', async () => {
      mockBoardingService.approveExeatRequest.mockRejectedValue(new Error('Not pending'));
      await expect(controller.approveExeat('e1', mockReq())).rejects.toThrow('Not pending');
    });
  });

  // ========== Branch coverage: ?? falsy paths and ternary coverage ==========
  describe('branch coverage — missing tenant_id / sub triggers ?? falsy path', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;
    const reqEmpty = () => ({ user: {} }) as unknown as Request;

    // createDormitory — tenant_id ?? '' → throws
    it('createDormitory with missing tenant_id should throw', () => {
      expect(() => controller.createDormitory({} as any, reqNoTenant())).toThrow(BadRequestException);
    });

    // findAllDormitories — tenant_id ?? '' + ternary on isActive
    it('findAllDormitories with missing tenant_id and no isActive', () => {
      controller.findAllDormitories(reqNoTenant());
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith('', { type: undefined, isActive: undefined });
    });

    it('findAllDormitories with isActive=true', () => {
      controller.findAllDormitories(mockReq(), undefined, 'true');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith('tenant-1', { type: undefined, isActive: true });
    });

    it('findAllDormitories with isActive=false', () => {
      controller.findAllDormitories(mockReq(), undefined, 'false');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith('tenant-1', { type: undefined, isActive: false });
    });

    // findDormitory — tenant_id ?? ''
    it('findDormitory with missing tenant_id', () => {
      controller.findDormitory('d1', reqNoTenant());
      expect(mockBoardingService.findDormitoryById).toHaveBeenCalledWith('d1', '');
    });

    // updateDormitory — tenant_id ?? ''
    it('updateDormitory with missing tenant_id', () => {
      controller.updateDormitory('d1', {} as any, reqNoTenant());
      expect(mockBoardingService.updateDormitory).toHaveBeenCalledWith('d1', '', expect.anything());
    });

    // deleteDormitory — tenant_id ?? ''
    it('deleteDormitory with missing tenant_id', () => {
      controller.deleteDormitory('d1', reqNoTenant());
      expect(mockBoardingService.deleteDormitory).toHaveBeenCalledWith('d1', '');
    });

    // createRoom — tenant_id ?? ''
    it('createRoom with missing tenant_id', () => {
      controller.createRoom({} as any, reqNoTenant());
      expect(mockBoardingService.createRoom).toHaveBeenCalledWith('', expect.anything());
    });

    // findAllRooms — tenant_id ?? '' + optional dormitoryId
    it('findAllRooms with missing tenant_id', () => {
      controller.findAllRooms(reqNoTenant());
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith('', undefined);
    });

    it('findAllRooms with dormitoryId', () => {
      controller.findAllRooms(mockReq(), 'd1');
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith('tenant-1', 'd1');
    });

    // updateRoom — tenant_id ?? ''
    it('updateRoom with missing tenant_id', () => {
      controller.updateRoom('r1', {} as any, reqNoTenant());
      expect(mockBoardingService.updateRoom).toHaveBeenCalledWith('r1', '', expect.anything());
    });

    // deleteRoom — tenant_id ?? ''
    it('deleteRoom with missing tenant_id', () => {
      controller.deleteRoom('r1', reqNoTenant());
      expect(mockBoardingService.deleteRoom).toHaveBeenCalledWith('r1', '');
    });

    // allocateBed — tenant_id ?? ''
    it('allocateBed with missing tenant_id', () => {
      const data = { student_id: 's1', room_id: 'r1', bed_number: 'B1', startDate: '2024-01-15' } as any;
      controller.allocateBed(data, reqNoTenant());
      expect(mockBoardingService.allocateBed).toHaveBeenCalledWith(expect.objectContaining({ tenantId: '' }));
    });

    // endAllocation — tenant_id ?? ''
    it('endAllocation with missing tenant_id', () => {
      controller.endAllocation('a1', { endDate: '2024-06-30' } as any, reqNoTenant());
      expect(mockBoardingService.endBedAllocation).toHaveBeenCalledWith('a1', '', expect.any(Date));
    });

    // findAllocations — tenant_id ?? ''
    it('findAllocations with missing tenant_id', () => {
      controller.findAllocations(reqNoTenant());
      expect(mockBoardingService.findBedAllocations).toHaveBeenCalledWith('', { roomId: undefined, studentId: undefined, status: undefined });
    });

    // createExeat — tenant_id ?? '' → throws
    it('createExeat with missing tenant_id should throw', () => {
      expect(() => controller.createExeat({} as any, reqNoTenant())).toThrow(BadRequestException);
    });

    // findExeats — tenant_id ?? '' + ternaries on fromDate/toDate
    it('findExeats with missing tenant_id and no dates', () => {
      controller.findExeats(reqNoTenant());
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith('', expect.objectContaining({
        fromDate: undefined, toDate: undefined,
      }));
    });

    it('findExeats with dates', () => {
      controller.findExeats(mockReq(), undefined, undefined, '2024-01-01', '2024-12-31');
      expect(mockBoardingService.findExeatRequests).toHaveBeenCalledWith('tenant-1', expect.objectContaining({
        fromDate: expect.any(Date), toDate: expect.any(Date),
      }));
    });

    // approveExeat — tenant_id ?? '' AND sub ?? ''
    it('approveExeat with missing tenant_id and sub', () => {
      controller.approveExeat('e1', reqEmpty());
      expect(mockBoardingService.approveExeatRequest).toHaveBeenCalledWith('e1', '', '');
    });

    // rejectExeat — tenant_id ?? ''
    it('rejectExeat with missing tenant_id', () => {
      controller.rejectExeat('e1', { reason: 'No' } as any, reqNoTenant());
      expect(mockBoardingService.rejectExeatRequest).toHaveBeenCalledWith('e1', '', 'No');
    });

    // recordExeatReturn — tenant_id ?? ''
    it('recordExeatReturn with missing tenant_id', () => {
      controller.recordExeatReturn('e1', reqNoTenant());
      expect(mockBoardingService.recordExeatReturn).toHaveBeenCalledWith('e1', '');
    });

    // createMessBill — tenant_id ?? '' → throws
    it('createMessBill with missing tenant_id should throw', () => {
      expect(() => controller.createMessBill({} as any, reqNoTenant())).toThrow(BadRequestException);
    });

    // findMessBills — tenant_id ?? ''
    it('findMessBills with missing tenant_id', () => {
      controller.findMessBills(reqNoTenant());
      expect(mockBoardingService.findMessBills).toHaveBeenCalledWith('', { hostelAllocationId: undefined, status: undefined });
    });

    // updateMessBill — tenant_id ?? ''
    it('updateMessBill with missing tenant_id', () => {
      controller.updateMessBill('mb1', {} as any, reqNoTenant());
      expect(mockBoardingService.updateMessBill).toHaveBeenCalledWith('mb1', expect.anything(), '');
    });

    // getStats — tenant_id ?? ''
    it('getStats with missing tenant_id', () => {
      controller.getStats(reqNoTenant());
      expect(mockBoardingService.getBoardingStats).toHaveBeenCalledWith('');
    });
  });
});
