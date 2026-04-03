import { Test, TestingModule } from '@nestjs/testing';
import { PaymentCleanupService } from './payment-cleanup.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

describe('PaymentCleanupService', () => {
  let service: PaymentCleanupService;

  const mockPrismaService = {
    payments: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    fee_balances: {
      update: jest.fn(),
    },
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue(null),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentCleanupService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<PaymentCleanupService>(PaymentCleanupService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('handleStalePendingPayments', () => {
    it('should process stale payments without errors when none exist', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([]);

      await service.handleStalePendingPayments();

      expect(mockPrismaService.payments.findMany).toHaveBeenCalled();
    });
  });
});
