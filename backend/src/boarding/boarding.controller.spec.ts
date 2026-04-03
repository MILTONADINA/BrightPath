import { Test, TestingModule } from '@nestjs/testing';
import { BoardingController } from './boarding.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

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

  it('should have GET methods', () => {
    expect(controller.findAllDormitories).toBeDefined();
    expect(controller.findDormitory).toBeDefined();
    expect(controller.findAllRooms).toBeDefined();
    expect(controller.findAllocations).toBeDefined();
    expect(controller.findExeats).toBeDefined();
    expect(controller.findMessBills).toBeDefined();
    expect(controller.getStats).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createDormitory).toBeDefined();
    expect(controller.createRoom).toBeDefined();
    expect(controller.allocateBed).toBeDefined();
    expect(controller.createExeat).toBeDefined();
    expect(controller.createMessBill).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateDormitory).toBeDefined();
    expect(controller.updateRoom).toBeDefined();
    expect(controller.updateMessBill).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteDormitory).toBeDefined();
    expect(controller.deleteRoom).toBeDefined();
  });
});
