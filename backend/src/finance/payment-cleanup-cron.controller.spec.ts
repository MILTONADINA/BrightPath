import { Test, TestingModule } from '@nestjs/testing';
import { PaymentCleanupCronController } from './payment-cleanup-cron.controller';
import { PaymentCleanupCoreService } from './payment-cleanup-core.service';
import { PlatformPaymentRedrive } from '../platform-payment-api/platform-payment-redrive';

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

  it('runs the cleanup and returns ok', async () => {
    const result = await controller.run();
    expect(handleStalePendingPayments).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });

  it('PPR-AC15: runs the platform re-drive, whose failure fails nothing', async () => {
    const run = jest.fn().mockRejectedValue(new Error('database away'));
    const module = await Test.createTestingModule({
      controllers: [PaymentCleanupCronController],
      providers: [
        {
          provide: PaymentCleanupCoreService,
          useValue: { handleStalePendingPayments },
        },
        { provide: PlatformPaymentRedrive, useValue: { run } },
      ],
    }).compile();
    await expect(
      module.get(PaymentCleanupCronController).run(),
    ).resolves.toEqual({ ok: true });
    expect(run).toHaveBeenCalledTimes(1);
    expect(handleStalePendingPayments).toHaveBeenCalledTimes(1);
  });
});
