import { Test, TestingModule } from '@nestjs/testing';
import { WebhookCronController } from './webhook-cron.controller';
import { WebhookProcessor } from './processors/webhook.processor';
import { WebhookRetentionService } from './webhook-retention.service';
import {
  WEBHOOK_DRAIN_DEFAULT_BATCH,
  WEBHOOK_DRAIN_DEFAULT_BUDGET_MS,
  WEBHOOK_DRAIN_MAX_BATCH,
  runWebhookCron,
  webhookCronOptionsFromEnv,
} from './webhook-cron.helper';

// Feature 76 FR-006 / FR-008 / US-76.2 (BP-BLUEPRINT-0460-AC-001).
// Authorization is enforced by CronSecretGuard (see cron-secret.guard.spec.ts).
let admitted = false;
jest.mock('../integrations/webhook-admission.guard', () => ({
  isWebhookFeatureAdmitted: () => admitted,
}));

describe('WebhookCronController (FR-006, FR-008, US-76.2)', () => {
  let controller: WebhookCronController;
  const drain = jest.fn();
  const purgeExpired = jest.fn();
  const purgeTenant = jest.fn();
  const envBackup = { ...process.env };

  beforeEach(async () => {
    jest.clearAllMocks();
    admitted = false;
    delete process.env.WEBHOOK_DRAIN_BUDGET_MS;
    delete process.env.WEBHOOK_DRAIN_BATCH;
    purgeExpired.mockResolvedValue({
      purged: true,
      policy_version: 1,
      deliveries: 2,
    });
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WebhookCronController],
      providers: [
        { provide: WebhookProcessor, useValue: { drain } },
        {
          provide: WebhookRetentionService,
          useValue: { purgeExpired, purgeTenant },
        },
      ],
    }).compile();
    controller = module.get(WebhookCronController);
  });

  afterAll(() => {
    process.env = envBackup;
  });

  it('FR-001 deny by default: not admitted performs no drain, reclaim or purge', async () => {
    const result = await controller.drain();
    expect(result).toEqual({
      admitted: false,
      reason: 'not_admitted',
      attempted: 0,
      batches: 0,
      retention: null,
    });
    expect(drain).not.toHaveBeenCalled();
    expect(purgeExpired).not.toHaveBeenCalled();
    expect(purgeTenant).not.toHaveBeenCalled();
  });

  it('admitted: drains the leased outbox with one worker id, then purges expired rows', async () => {
    admitted = true;
    drain
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    const result = await controller.drain();
    expect(drain).toHaveBeenCalledTimes(3);
    const workerIds = new Set(drain.mock.calls.map((c) => c[0]));
    expect(workerIds.size).toBe(1);
    expect(drain.mock.calls[0][1]).toBe(WEBHOOK_DRAIN_DEFAULT_BATCH);
    expect(purgeExpired).toHaveBeenCalledTimes(1);
    expect(purgeExpired.mock.invocationCallOrder[0]).toBeGreaterThan(
      drain.mock.invocationCallOrder[2],
    );
    expect(result).toEqual({
      admitted: true,
      attempted: 4,
      batches: 3,
      budget_exhausted: false,
      retention: { purged: true, policy_version: 1, deliveries: 2 },
    });
  });

  it('never exposes the tenant purge through the cron route (FR-008 open question)', async () => {
    admitted = true;
    drain.mockResolvedValue(0);
    await controller.drain();
    expect(purgeTenant).not.toHaveBeenCalled();
  });

  it('reads WEBHOOK_DRAIN_BATCH from env, clamped to 100', async () => {
    admitted = true;
    process.env.WEBHOOK_DRAIN_BATCH = '5000';
    drain.mockResolvedValue(0);
    await controller.drain();
    expect(drain.mock.calls[0][1]).toBe(WEBHOOK_DRAIN_MAX_BATCH);
  });
});

describe('runWebhookCron budget loop (FR-006)', () => {
  const purgeExpired = jest
    .fn()
    .mockResolvedValue({ purged: false, reason: 'no_retention_policy' });

  it('stops as soon as drain returns 0', async () => {
    const drain = jest
      .fn()
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(0)
      .mockResolvedValue(9);
    const result = await runWebhookCron(
      () => true,
      { drain },
      { purgeExpired },
      { budgetMs: 60_000, batch: 10 },
    );
    expect(drain).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      admitted: true,
      attempted: 2,
      batches: 2,
      budget_exhausted: false,
    });
  });

  it('stops when the time budget is spent even if work remains', async () => {
    let t = 0;
    const clock = () => t;
    const drain = jest.fn().mockImplementation(async () => {
      t += 400;
      return 10;
    });
    const result = await runWebhookCron(
      () => true,
      { drain },
      { purgeExpired },
      { budgetMs: 1_000, batch: 10, clock },
    );
    expect(drain).toHaveBeenCalledTimes(3);
    expect(result).toMatchObject({
      attempted: 30,
      batches: 3,
      budget_exhausted: true,
    });
    expect(purgeExpired).toHaveBeenCalled();
  });

  it('kill switch flipped mid-run stops further batches and skips the purge', async () => {
    let open = true;
    const purge = jest.fn();
    const drain = jest.fn().mockImplementation(async () => {
      open = false;
      return 10;
    });
    const result = await runWebhookCron(
      () => open,
      { drain },
      { purgeExpired: purge },
      { budgetMs: 60_000, batch: 10 },
    );
    expect(drain).toHaveBeenCalledTimes(1);
    expect(purge).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      attempted: 10,
      retention: { purged: false, reason: 'not_admitted' },
    });
  });

  it('uses safe defaults for missing or invalid env values', () => {
    expect(webhookCronOptionsFromEnv({})).toEqual({
      budgetMs: WEBHOOK_DRAIN_DEFAULT_BUDGET_MS,
      batch: WEBHOOK_DRAIN_DEFAULT_BATCH,
    });
    expect(
      webhookCronOptionsFromEnv({
        WEBHOOK_DRAIN_BUDGET_MS: 'abc',
        WEBHOOK_DRAIN_BATCH: '-3',
      }),
    ).toEqual({
      budgetMs: WEBHOOK_DRAIN_DEFAULT_BUDGET_MS,
      batch: 1,
    });
  });
});
