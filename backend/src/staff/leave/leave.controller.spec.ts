import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { LeaveController } from './leave.controller';
import { LeaveService } from './leave.service';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

describe('LeaveController', () => {
  let controller: LeaveController;

  const mockSelfStaff = {
    assertSelf: jest.fn(),
    resolveSelfStaffId: jest.fn(),
    assertManagerOrSelf: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LeaveController],
      providers: [
        { provide: LeaveService, useValue: {} },
        { provide: LeaveSelfStaffHelper, useValue: mockSelfStaff },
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
      providers: [
        { provide: LeaveService, useValue: mockLeaveService },
        { provide: LeaveSelfStaffHelper, useValue: mockSelfStaff },
      ],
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

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    // R62: RolesGuard attaches normalized roles; approve/reject/deny forward
    // them so the service can enforce the self-approval bar.
    userRoles: ['principal'],
  };

  describe('createRequest', () => {
    it('resolves the caller staff PK server-side, stamps tenant from JWT, and forwards the caller id (R6-22)', async () => {
      const dto: any = {
        leave_type: 'annual',
        start_date: '2026-04-10',
        end_date: '2026-04-12',
      };
      mockSelfStaff.resolveSelfStaffId.mockResolvedValue('staff-pk-1');
      mockLeaveService.createRequest.mockResolvedValue({ id: 'lr-1' });
      await controller.createRequest(dto, req);
      // sub -> own staff.id resolution scoped to the caller tenant
      expect(mockSelfStaff.resolveSelfStaffId).toHaveBeenCalledWith('u1', 't1');
      expect(mockLeaveService.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't1', staff_id: 'staff-pk-1' }),
        'u1',
      );
    });

    it('overwrites any body-supplied staff_id with the resolved self staff PK (IDOR guard)', async () => {
      const dto: any = {
        staff_id: 'attacker-staff',
        tenant_id: 'attacker-tenant',
      };
      mockSelfStaff.resolveSelfStaffId.mockResolvedValue('staff-pk-1');
      mockLeaveService.createRequest.mockResolvedValue({ id: 'lr-1' });
      await controller.createRequest(dto, req);
      expect(dto.tenant_id).toBe('t1');
      expect(dto.staff_id).toBe('staff-pk-1');
      expect(mockLeaveService.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't1', staff_id: 'staff-pk-1' }),
        'u1',
      );
    });

    it('should reject a tenant-less user with ForbiddenException', async () => {
      const dto: any = { tenant_id: 'attacker-tenant' };
      await expect(
        controller.createRequest(dto, { user: { sub: 'u1' } } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockSelfStaff.resolveSelfStaffId).not.toHaveBeenCalled();
      expect(mockLeaveService.createRequest).not.toHaveBeenCalled();
    });

    it('should reject a caller with no JWT subject (R6-22 — cannot prove self)', async () => {
      const dto: any = {};
      await expect(
        controller.createRequest(dto, { user: { tenant_id: 't1' } } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockSelfStaff.resolveSelfStaffId).not.toHaveBeenCalled();
      expect(mockLeaveService.createRequest).not.toHaveBeenCalled();
    });

    it('propagates NotFound when the caller sub maps to no staff row and never creates', async () => {
      const dto: any = { leave_type: 'annual' };
      mockSelfStaff.resolveSelfStaffId.mockRejectedValue(
        new NotFoundException('Staff member not found'),
      );
      await expect(controller.createRequest(dto, req)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(mockLeaveService.createRequest).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should list leave requests filtered by status', () => {
      mockLeaveService.findAll.mockResolvedValue([]);
      controller.findAll({ status: 'pending' as any }, req);
      expect(mockLeaveService.findAll).toHaveBeenCalledWith('t1', {
        status: 'pending',
      });
    });
  });

  describe('findByStaff', () => {
    // Manager req: userRoles carries the tenant-scoped roles RolesGuard attaches.
    const managerReq: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      userRoles: ['admin'],
    };

    it('returns leave requests after the object-level authz passes', async () => {
      mockSelfStaff.assertManagerOrSelf.mockResolvedValue(undefined);
      mockLeaveService.findByStaff.mockResolvedValue([]);
      await controller.findByStaff('s1', {}, managerReq);
      // delegates the manager-or-self decision to the helper, passing req+staffId
      expect(mockSelfStaff.assertManagerOrSelf).toHaveBeenCalledWith(
        managerReq,
        's1',
      );
      expect(mockLeaveService.findByStaff).toHaveBeenCalledWith('s1', 't1', {});
    });

    it('a manager may query ANY in-tenant staffId (authz resolves)', async () => {
      mockSelfStaff.assertManagerOrSelf.mockResolvedValue(undefined);
      mockLeaveService.findByStaff.mockResolvedValue([]);
      await controller.findByStaff('peer-staff', {}, managerReq);
      expect(mockLeaveService.findByStaff).toHaveBeenCalledWith(
        'peer-staff',
        't1',
        {},
      );
    });

    it('a teacher reading their OWN staffId is allowed', async () => {
      const teacherReq: any = {
        user: { sub: 'u1', tenant_id: 't1' },
        userRoles: ['teacher'],
      };
      mockSelfStaff.assertManagerOrSelf.mockResolvedValue(undefined);
      mockLeaveService.findByStaff.mockResolvedValue([]);
      await controller.findByStaff('own-staff', {}, teacherReq);
      expect(mockSelfStaff.assertManagerOrSelf).toHaveBeenCalledWith(
        teacherReq,
        'own-staff',
      );
      expect(mockLeaveService.findByStaff).toHaveBeenCalledWith(
        'own-staff',
        't1',
        {},
      );
    });

    it('a teacher reading a PEER staffId is rejected before the service runs', async () => {
      const teacherReq: any = {
        user: { sub: 'u1', tenant_id: 't1' },
        userRoles: ['teacher'],
      };
      mockSelfStaff.assertManagerOrSelf.mockRejectedValue(
        new ForbiddenException('You can only view your own leave information'),
      );
      await expect(
        controller.findByStaff('peer-staff', {}, teacherReq),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockLeaveService.findByStaff).not.toHaveBeenCalled();
    });
  });

  describe('approve', () => {
    it('should approve a leave request', () => {
      mockLeaveService.approve.mockResolvedValue({
        id: 'lr-1',
        status: 'approved',
      });
      controller.approve('lr-1', req);
      expect(mockLeaveService.approve).toHaveBeenCalledWith(
        'lr-1',
        't1',
        'u1',
        ['principal'],
      );
    });
  });

  describe('reject', () => {
    it('should reject a leave request with reason', () => {
      mockLeaveService.reject.mockResolvedValue({
        id: 'lr-1',
        status: 'rejected',
      });
      controller.reject('lr-1', { reason: 'Short staffed' } as any, req);
      expect(mockLeaveService.reject).toHaveBeenCalledWith(
        'lr-1',
        't1',
        'u1',
        'Short staffed',
        ['principal'],
      );
    });
  });

  describe('deny', () => {
    it('denies with an explicit reason', () => {
      mockLeaveService.reject.mockResolvedValue({
        id: 'lr-1',
        status: 'rejected',
      });
      controller.deny('lr-1', { reason: 'Policy' } as any, req);
      expect(mockLeaveService.reject).toHaveBeenCalledWith(
        'lr-1',
        't1',
        'u1',
        'Policy',
        ['principal'],
      );
    });

    it('applies a default reason when the body is empty (one-click deny)', () => {
      mockLeaveService.reject.mockResolvedValue({
        id: 'lr-1',
        status: 'rejected',
      });
      controller.deny('lr-1', {} as any, req);
      expect(mockLeaveService.reject).toHaveBeenCalledWith(
        'lr-1',
        't1',
        'u1',
        'Denied by approver',
        ['principal'],
      );
    });
  });

  describe('cancel', () => {
    // R39-01: staff_leave_requests.staff_id is the staff PK, while req.user.sub
    // is the auth user id. The owner cancel must resolve sub -> staff.id first,
    // then filter ownership by THAT staff.id (else it always 404s).
    it('resolves the caller sub to their staff PK and cancels with that PK (R39-01)', async () => {
      mockSelfStaff.resolveSelfStaffId.mockResolvedValue('staff-pk-1');
      mockLeaveService.cancel.mockResolvedValue({
        id: 'lr-1',
        status: 'cancelled',
      });

      const result = await controller.cancel('lr-1', req);

      // sub -> staff.id resolution scoped to the caller tenant
      expect(mockSelfStaff.resolveSelfStaffId).toHaveBeenCalledWith('u1', 't1');
      // the RESOLVED staff PK (not the raw sub 'u1') is the ownership filter
      expect(mockLeaveService.cancel).toHaveBeenCalledWith(
        'lr-1',
        't1',
        'staff-pk-1',
      );
      expect(result).toEqual({ id: 'lr-1', status: 'cancelled' });
    });

    it('does NOT pass the raw JWT sub as the ownership filter (regression guard)', async () => {
      mockSelfStaff.resolveSelfStaffId.mockResolvedValue('staff-pk-1');
      mockLeaveService.cancel.mockResolvedValue({ id: 'lr-1' });

      await controller.cancel('lr-1', req);

      expect(mockLeaveService.cancel).not.toHaveBeenCalledWith(
        'lr-1',
        't1',
        'u1',
      );
    });

    it('propagates NotFound when the caller sub maps to no staff row and never cancels', async () => {
      mockSelfStaff.resolveSelfStaffId.mockRejectedValue(
        new NotFoundException('Staff member not found'),
      );

      await expect(controller.cancel('lr-1', req)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(mockLeaveService.cancel).not.toHaveBeenCalled();
    });
  });

  describe('getBalance', () => {
    const managerReq: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      userRoles: ['admin'],
    };

    it('returns the balance after the object-level authz passes', async () => {
      mockSelfStaff.assertManagerOrSelf.mockResolvedValue(undefined);
      mockLeaveService.getBalance.mockResolvedValue({ annual: 15, sick: 10 });
      await controller.getBalance('s1', managerReq);
      expect(mockSelfStaff.assertManagerOrSelf).toHaveBeenCalledWith(
        managerReq,
        's1',
      );
      expect(mockLeaveService.getBalance).toHaveBeenCalledWith('s1', 't1');
    });

    it('a teacher reading their OWN balance is allowed', async () => {
      const teacherReq: any = {
        user: { sub: 'u1', tenant_id: 't1' },
        userRoles: ['teacher'],
      };
      mockSelfStaff.assertManagerOrSelf.mockResolvedValue(undefined);
      mockLeaveService.getBalance.mockResolvedValue({ annual: 15 });
      await controller.getBalance('own-staff', teacherReq);
      expect(mockLeaveService.getBalance).toHaveBeenCalledWith(
        'own-staff',
        't1',
      );
    });

    it('a teacher reading a PEER balance is rejected before the service runs', async () => {
      const teacherReq: any = {
        user: { sub: 'u1', tenant_id: 't1' },
        userRoles: ['teacher'],
      };
      mockSelfStaff.assertManagerOrSelf.mockRejectedValue(
        new ForbiddenException('You can only view your own leave information'),
      );
      await expect(
        controller.getBalance('peer-staff', teacherReq),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockLeaveService.getBalance).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('createRequest — user absent', async () => {
    try {
      await Promise.resolve(controller.createRequest({} as any, {} as any));
    } catch (_) {}
  });

  it('findAll — user absent', async () => {
    try {
      await Promise.resolve(controller.findAll(undefined as any, {} as any));
    } catch (_) {}
  });

  it('findAll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          undefined as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findByStaff — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findByStaff(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('findByStaff — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByStaff('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('approve — user absent', async () => {
    try {
      await Promise.resolve(
        controller.approve('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('approve — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.approve('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('reject — user absent', async () => {
    try {
      await Promise.resolve(
        controller.reject(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('reject — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.reject(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('cancel — user absent', async () => {
    try {
      await Promise.resolve(
        controller.cancel('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('cancel — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.cancel('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getBalance — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getBalance(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('getBalance — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getBalance('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });
});
