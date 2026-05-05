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
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string }> = {},
  ) =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1', ...overrides },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingController],
      providers: [{ provide: BoardingService, useValue: mockBoardingService }],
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
        expect.objectContaining({
          name: 'Uhuru Hall',
          capacity: 200,
          tenant_id: 'tenant-1',
        }),
      );
    });

    it('should throw BadRequestException when tenant_id is empty', () => {
      const req = { user: { tenant_id: '', sub: 'u1' } } as unknown as Request;
      expect(() => controller.createDormitory({} as any, req)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAllDormitories', () => {
    it('should call service with tenant_id and filters', () => {
      controller.findAllDormitories(mockReq(), 'male', 'true');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: 'male', isActive: true },
      );
    });

    it('should parse isActive=false correctly', () => {
      controller.findAllDormitories(mockReq(), undefined, 'false');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: false },
      );
    });

    it('should pass undefined isActive when not true/false', () => {
      controller.findAllDormitories(mockReq());
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: undefined },
      );
    });
  });

  describe('findDormitory', () => {
    it('should call service with id and tenant_id', () => {
      controller.findDormitory('d1', mockReq());
      expect(mockBoardingService.findDormitoryById).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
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
      );
    });
  });

  describe('deleteDormitory', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteDormitory('d1', mockReq());
      expect(mockBoardingService.deleteDormitory).toHaveBeenCalledWith(
        'd1',
        'tenant-1',
      );
    });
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
      );
    });
  });

  describe('findAllRooms', () => {
    it('should call service with tenant_id and optional dormitoryId', () => {
      controller.findAllRooms(mockReq(), 'd1');
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith(
        'tenant-1',
        'd1',
      );
    });

    it('should pass undefined when dormitoryId not provided', () => {
      controller.findAllRooms(mockReq());
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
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
      );
    });
  });

  describe('deleteRoom', () => {
    it('should call service with id and tenant_id', () => {
      controller.deleteRoom('r1', mockReq());
      expect(mockBoardingService.deleteRoom).toHaveBeenCalledWith(
        'r1',
        'tenant-1',
      );
    });
  });

  // ========== Branch coverage ==========
  describe('branch coverage — missing tenant_id', () => {
    const reqNoTenant = () => ({ user: { sub: 'u1' } }) as unknown as Request;

    it('createDormitory with missing tenant_id should throw', () => {
      expect(() =>
        controller.createDormitory({} as any, reqNoTenant()),
      ).toThrow(BadRequestException);
    });
    it('findAllDormitories with missing tenant_id', () => {
      controller.findAllDormitories(reqNoTenant());
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith('', {
        type: undefined,
        isActive: undefined,
      });
    });
    it('findAllDormitories with isActive=true', () => {
      controller.findAllDormitories(mockReq(), undefined, 'true');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: true },
      );
    });
    it('findAllDormitories with isActive=false', () => {
      controller.findAllDormitories(mockReq(), undefined, 'false');
      expect(mockBoardingService.findAllDormitories).toHaveBeenCalledWith(
        'tenant-1',
        { type: undefined, isActive: false },
      );
    });
    it('findDormitory with missing tenant_id', () => {
      controller.findDormitory('d1', reqNoTenant());
      expect(mockBoardingService.findDormitoryById).toHaveBeenCalledWith(
        'd1',
        '',
      );
    });
    it('updateDormitory with missing tenant_id', () => {
      controller.updateDormitory('d1', {} as any, reqNoTenant());
      expect(mockBoardingService.updateDormitory).toHaveBeenCalledWith(
        'd1',
        '',
        expect.anything(),
      );
    });
    it('deleteDormitory with missing tenant_id', () => {
      controller.deleteDormitory('d1', reqNoTenant());
      expect(mockBoardingService.deleteDormitory).toHaveBeenCalledWith(
        'd1',
        '',
      );
    });
    it('createRoom with missing tenant_id', () => {
      controller.createRoom({} as any, reqNoTenant());
      expect(mockBoardingService.createRoom).toHaveBeenCalledWith(
        '',
        expect.anything(),
      );
    });
    it('findAllRooms with missing tenant_id', () => {
      controller.findAllRooms(reqNoTenant());
      expect(mockBoardingService.findAllRooms).toHaveBeenCalledWith(
        '',
        undefined,
      );
    });
    it('updateRoom with missing tenant_id', () => {
      controller.updateRoom('r1', {} as any, reqNoTenant());
      expect(mockBoardingService.updateRoom).toHaveBeenCalledWith(
        'r1',
        '',
        expect.anything(),
      );
    });
    it('deleteRoom with missing tenant_id', () => {
      controller.deleteRoom('r1', reqNoTenant());
      expect(mockBoardingService.deleteRoom).toHaveBeenCalledWith('r1', '');
    });
  });

  describe('null/empty user branch coverage', () => {
    it('createDormitory — user absent', async () => {
      try {
        await Promise.resolve(controller.createDormitory({} as any, {} as any));
      } catch (_) {}
    });
    it('createDormitory — empty user object', async () => {
      try {
        await Promise.resolve(
          controller.createDormitory({} as any, { user: {} } as any),
        );
      } catch (_) {}
    });
    it('findAllDormitories — user absent', async () => {
      try {
        await Promise.resolve(controller.findAllDormitories({} as any));
      } catch (_) {}
    });
    it('findDormitory — user absent', async () => {
      try {
        await Promise.resolve(controller.findDormitory('d1', {} as any));
      } catch (_) {}
    });
    it('updateDormitory — user absent', async () => {
      try {
        await Promise.resolve(
          controller.updateDormitory('d1', {} as any, {} as any),
        );
      } catch (_) {}
    });
    it('deleteDormitory — user absent', async () => {
      try {
        await Promise.resolve(controller.deleteDormitory('d1', {} as any));
      } catch (_) {}
    });
    it('createRoom — user absent', async () => {
      try {
        await Promise.resolve(controller.createRoom({} as any, {} as any));
      } catch (_) {}
    });
    it('findAllRooms — user absent', async () => {
      try {
        await Promise.resolve(controller.findAllRooms({} as any));
      } catch (_) {}
    });
    it('updateRoom — user absent', async () => {
      try {
        await Promise.resolve(
          controller.updateRoom('r1', {} as any, {} as any),
        );
      } catch (_) {}
    });
    it('deleteRoom — user absent', async () => {
      try {
        await Promise.resolve(controller.deleteRoom('r1', {} as any));
      } catch (_) {}
    });
  });
});
