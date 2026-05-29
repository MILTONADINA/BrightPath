import { Test, TestingModule } from '@nestjs/testing';
import { JobQueueController } from './job-queue.controller';
import { JobDrainService } from './job-drain.service';

// Authorization is enforced by CronSecretGuard (see cron-secret.guard.spec.ts);
// this spec covers the controller's delegation to JobDrainService.
describe('JobQueueController', () => {
  let controller: JobQueueController;
  const drain = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    drain.mockResolvedValue({ processed: 2, failed: 0, remaining: 0 });

    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobQueueController],
      providers: [{ provide: JobDrainService, useValue: { drain } }],
    }).compile();

    controller = module.get<JobQueueController>(JobQueueController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the drain service and returns its summary', async () => {
    const result = await controller.drain();
    expect(drain).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ processed: 2, failed: 0, remaining: 0 });
  });
});
