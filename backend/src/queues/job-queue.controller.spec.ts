import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JobQueueController } from './job-queue.controller';
import { JobDrainService } from './job-drain.service';

describe('JobQueueController', () => {
  let controller: JobQueueController;
  const drain = jest.fn();
  const originalSecret = process.env.CRON_SECRET;

  beforeEach(async () => {
    jest.clearAllMocks();
    drain.mockResolvedValue({ processed: 2, failed: 0, remaining: 0 });

    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobQueueController],
      providers: [{ provide: JobDrainService, useValue: { drain } }],
    }).compile();

    controller = module.get<JobQueueController>(JobQueueController);
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('drains when the bearer token matches CRON_SECRET', async () => {
    process.env.CRON_SECRET = 's3cr3t';
    const result = await controller.drain('Bearer s3cr3t');
    expect(drain).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ processed: 2, failed: 0, remaining: 0 });
  });

  it('rejects when CRON_SECRET is not configured', async () => {
    delete process.env.CRON_SECRET;
    await expect(controller.drain('Bearer anything')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(drain).not.toHaveBeenCalled();
  });

  it('rejects a missing Authorization header', async () => {
    process.env.CRON_SECRET = 's3cr3t';
    await expect(controller.drain(undefined)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(drain).not.toHaveBeenCalled();
  });

  it('rejects a wrong bearer token', async () => {
    process.env.CRON_SECRET = 's3cr3t';
    await expect(controller.drain('Bearer nope')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(drain).not.toHaveBeenCalled();
  });

  it('rejects a non-bearer scheme', async () => {
    process.env.CRON_SECRET = 's3cr3t';
    await expect(controller.drain('Basic s3cr3t')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
