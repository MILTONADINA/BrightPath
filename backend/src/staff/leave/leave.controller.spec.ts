import { Test, TestingModule } from '@nestjs/testing';
import { LeaveController } from './leave.controller';
import { LeaveService } from './leave.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

describe('LeaveController', () => {
  let controller: LeaveController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LeaveController],
      providers: [
        { provide: LeaveService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LeaveController>(LeaveController);
  });

  const mockLeaveService = {
    createRequest: jest.fn(),
    findAll: jest.fn(),
    findByStaff: jest.fn(),
    approve: jest.fn(),
    reject: jest.fn(),
    cancel: jest.fn(),
    getBalance: jest.fn(),
  };

  beforeEach(async () => {
    const module2: TestingModule = await Test.createTestingModule({
      controllers: [LeaveController],
      providers: [{ provide: LeaveService, useValue: mockLeaveService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module2.get<LeaveController>(LeaveController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('createRequest', () => {
    it('should create a leave request with tenant from JWT', () => {
      const dto: any = { staff_id: 's1', leave_type: 'annual', start_date: '2026-04-10', end_date: '2026-04-12' };
      mockLeaveService.createRequest.mockResolvedValue({ id: 'lr-1' });
      controller.createRequest(dto, req);
      expect(mockLeaveService.createRequest).toHaveBeenCalledWith(expect.objectContaining({ tenant_id: 't1' }));
    });
  });

  describe('findAll', () => {
    it('should list leave requests filtered by status', () => {
      mockLeaveService.findAll.mockResolvedValue([]);
      controller.findAll('pending', req);
      expect(mockLeaveService.findAll).toHaveBeenCalledWith('t1', 'pending');
    });
  });

  describe('findByStaff', () => {
    it('should return leave requests for a staff member', () => {
      mockLeaveService.findByStaff.mockResolvedValue([]);
      controller.findByStaff('s1', req);
      expect(mockLeaveService.findByStaff).toHaveBeenCalledWith('s1', 't1');
    });
  });

  describe('approve', () => {
    it('should approve a leave request', () => {
      mockLeaveService.approve.mockResolvedValue({ id: 'lr-1', status: 'approved' });
      controller.approve('lr-1', req);
      expect(mockLeaveService.approve).toHaveBeenCalledWith('lr-1', 't1', 'u1');
    });
  });

  describe('reject', () => {
    it('should reject a leave request with reason', () => {
      mockLeaveService.reject.mockResolvedValue({ id: 'lr-1', status: 'rejected' });
      controller.reject('lr-1', { reason: 'Short staffed' } as any, req);
      expect(mockLeaveService.reject).toHaveBeenCalledWith('lr-1', 't1', 'u1', 'Short staffed');
    });
  });

  describe('cancel', () => {
    it('should cancel a leave request', () => {
      mockLeaveService.cancel.mockResolvedValue({ id: 'lr-1', status: 'cancelled' });
      controller.cancel('lr-1', req);
      expect(mockLeaveService.cancel).toHaveBeenCalledWith('lr-1', 't1', 'u1');
    });
  });

  describe('getBalance', () => {
    it('should return leave balance for staff', () => {
      mockLeaveService.getBalance.mockResolvedValue({ annual: 15, sick: 10 });
      controller.getBalance('s1', req);
      expect(mockLeaveService.getBalance).toHaveBeenCalledWith('s1', 't1');
    });
  });
});
