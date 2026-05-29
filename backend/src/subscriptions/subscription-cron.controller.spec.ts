import { Test, TestingModule } from '@nestjs/testing';
import { SubscriptionCronController } from './subscription-cron.controller';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

describe('SubscriptionCronController', () => {
  let controller: SubscriptionCronController;
  const handleExpiration = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    handleExpiration.mockResolvedValue(undefined);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubscriptionCronController],
      providers: [
        {
          provide: SubscriptionLifecycleService,
          useValue: { handleExpiration },
        },
      ],
    }).compile();
    controller = module.get(SubscriptionCronController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('runs the lifecycle check and returns ok', async () => {
    const result = await controller.run();
    expect(handleExpiration).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });
});
