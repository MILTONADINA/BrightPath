import { Test, TestingModule } from '@nestjs/testing';
import { LeaveService } from './leave.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('LeaveService', () => {
  let service: LeaveService;

  const mockPrismaService = {
    staff_leave_requests: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    staff_leave_balances: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaveService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<LeaveService>(LeaveService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createRequest', () => {
    it('should throw if insufficient leave balance', async () => {
      mockPrismaService.staff_leave_balances.findUnique.mockResolvedValue({
        remaining_days: 2,
      });

      await expect(
        service.createRequest({
          staff_id: 'staff-1',
          leave_type: 'annual',
          tenant_id: 'tenant-1',
          total_days: 5,
          start_date: '2025-06-01',
          end_date: '2025-06-05',
        } as any),
      ).rejects.toThrow('Insufficient leave balance');
    });
  });
});
