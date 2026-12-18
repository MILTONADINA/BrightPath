import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { BoardingMessController } from './boarding-mess.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingMessController', () => {
  let controller: BoardingMessController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };

  const mockBoardingService = {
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
      organizationScope: schoolAScope,
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingMessController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BoardingMessController>(BoardingMessController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // A request with no user, or with an empty tenant/actor, must be refused
  // before any service (and so any service_role Prisma query) runs.
  async function expectRefusedWithoutServiceCall(
    invoke: () => unknown,
    refusal: abstract new (...args: never[]) => Error = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    for (const fn of Object.values(mockBoardingService)) {
      expect(fn).not.toHaveBeenCalled();
    }
  }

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
        schoolAScope,
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = {
        user: { tenant_id: '', sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      expect(() => controller.createMessBill({} as any, req)).toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('should throw BadRequestException when tenant_id is missing', () => {
      const req = {
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      expect(() => controller.createMessBill({} as any, req)).toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('createMessBill null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createMessBill({} as any, {} as any),
      );
    });
  });

  describe('findMessBills', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findMessBills(mockReq(), 'ha1', 'paid');
      expect(mockBoardingService.findMessBills).toHaveBeenCalledWith(
        'tenant-1',
        { hostelAllocationId: 'ha1', status: 'paid' },
        schoolAScope,
      );
    });

    it('findMessBills with missing tenant_id', async () => {
      const req = {
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(
        (async () => controller.findMessBills(req))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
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
        schoolAScope,
      );
    });

    it('updateMessBill with missing tenant_id', async () => {
      const req = {
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect(
        (async () => controller.updateMessBill('mb1', {} as never, req))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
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
        schoolAScope,
      );
    });

    it('getStats with missing tenant_id', async () => {
      const req = {
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      } as unknown as Request;
      await expect((async () => controller.getStats(req))()).rejects.toThrow(
        ForbiddenException,
      );
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });

    it('getStats null user', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.getStats({} as any),
      );
    });
  });
});
