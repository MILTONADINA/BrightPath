import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BoardingRoomsController } from './boarding-rooms.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingRoomsController', () => {
  let controller: BoardingRoomsController;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };

  const mockBoardingService = {
    createRoom: jest.fn(),
    findAllRooms: jest.fn(),
    updateRoom: jest.fn(),
    deleteRoom: jest.fn(),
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
      controllers: [BoardingRoomsController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<BoardingRoomsController>(BoardingRoomsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== ROOMS ==========
  describe('createRoom', () => {
    it('should call service with tenantId and data', () => {
      const data = {
        dormitory_id: 'd1',
        room_number: '101',
        capacity: 4,
      } as any;
      controller.createRoom(data, mockReq());
      expect(mockBoardingService.createRoom).toHaveBeenCalledWith(
        'tenant-1',
        expect.anything(),
        schoolAScope,
      );
    });
  });

  describe('findAllRooms', () => {
    it('should call service with tenant_id and optional dormitoryId', () => {
      controller.findAllRooms(mockReq(), 'd1');
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith(
        'tenant-1',
        'd1',
        { limit: undefined, after: undefined },
        schoolAScope,
      );
    });

    it('should pass undefined when dormitoryId not provided', () => {
      controller.findAllRooms(mockReq());
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        { limit: undefined, after: undefined },
        schoolAScope,
      );
    });
  });

  describe('updateRoom', () => {
    it('should call service with id, tenant_id, and data', () => {
      const data = { capacity: 6 } as any;
      controller.updateRoom('r1', data, mockReq());
      expect(mockBoardingService.updateRoom).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        expect.anything(),
        schoolAScope,
      );
    });
  });

  describe('deleteRoom', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRoom('r1', mockReq());
      expect(mockBoardingService.deleteRoom).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
        schoolAScope,
      );
    });
  });

  // ========== Branch coverage — missing tenant_id ==========
  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () =>
      ({
        user: { sub: 'u1' },
        organizationScope: emptyScope,
      }) as unknown as Request;

    it('createRoom with missing tenant_id', async () => {
      await expect(
        (async () => controller.createRoom({} as never, reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('findAllRooms with missing tenant_id', async () => {
      await expect(
        (async () => controller.findAllRooms(reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('updateRoom with missing tenant_id', async () => {
      await expect(
        (async () => controller.updateRoom('r1', {} as never, reqNoTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockBoardingService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
    it('deleteRoom with missing tenant_id', async () => {
      await expect(
        (async () => controller.deleteRoom('r1', reqNoTenant()))(),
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
      refusal: abstract new (...args: never[]) => Error = ForbiddenException,
    ): Promise<void> {
      await expect((async () => invoke())()).rejects.toThrow(refusal);
      for (const fn of Object.values(mockBoardingService)) {
        expect(fn).not.toHaveBeenCalled();
      }
    }

    it('createRoom — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.createRoom({} as any, {} as any),
      );
    });
    it('findAllRooms — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.findAllRooms({} as any),
      );
    });
    it('updateRoom — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.updateRoom('r1', {} as any, {} as any),
      );
    });
    it('deleteRoom — user absent', async () => {
      await expectRefusedWithoutServiceCall(() =>
        controller.deleteRoom('r1', {} as any),
      );
    });
  });
});
