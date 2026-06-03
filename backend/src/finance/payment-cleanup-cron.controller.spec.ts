import { Test, TestingModule } from '@nestjs/testing';
import { PaymentCleanupCronController } from './payment-cleanup-cron.controller';
import { PaymentCleanupCoreService } from './payment-cleanup-core.service';

describe('PaymentCleanupCronController', () => {
  let controller: PaymentCleanupCronController;
  const handleStalePendingPayments = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    handleStalePendingPayments.mockResolvedValue(undefined);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentCleanupCronController],
      providers: [
        {
          provide: PaymentCleanupCoreService,
          useValue: { handleStalePendingPayments },
        },
      ],
    }).compile();
    controller = module.get(PaymentCleanupCronController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('runs the cleanup and returns ok', async () => {
    const result = await controller.run();
    expect(handleStalePendingPayments).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });
});
