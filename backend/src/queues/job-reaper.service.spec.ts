import { Test, TestingModule } from '@nestjs/testing';
import { JobReaperService } from './job-reaper.service';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';
import * as webhookAdmission from '../integrations/webhook-admission.guard';
import {
  WEBHOOK_LEASE_MS,
  WebhookProcessor,
} from './processors/webhook.processor';
import {
  ORG,
  PUBLIC_RESOLVER,
  SUB_ID,
  TENANT,
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';
import { verifyWebhookSignature } from '../common/graph-provider-webhook-delivery-policy-helper';

describe('JobReaperService', () => {
  let service: JobReaperService;
  const queryRaw = jest.fn();
  const mockPrisma = { $queryRaw: queryRaw };
  const captureException = jest.fn();
  const mockSentry = { captureException };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobReaperService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: SentryService, useValue: mockSentry },
      ],
    }).compile();
    service = module.get<JobReaperService>(JobReaperService);
  });

  const row = (over: Record<string, unknown> = {}) => ({
    id: 'j1',
    queue: 'imports',
    name: 'student-import',
    payload: { id: 's1' },
    attempts: 1,
    tenant_id: 't1',
    last_error: null,
    status: 'failed',
    ...over,
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('reclaims via one UPDATE...RETURNING and returns the reclaimed count', async () => {
    queryRaw.mockResolvedValue([row(), row({ id: 'j2', status: 'pending' })]);
    const reclaimed = await service.reclaimOrphaned();
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(reclaimed).toBe(2);
    const sql = queryRaw.mock.calls[0][0] as { strings: string[] };
    // FR-003 (feature 95): expired leases in processing AND dispatching are
    // reclaimed, but a dispatching row is never re-run: it stays dispatching
    // and is marked indeterminate for reconciliation by effect id.
    const text = sql.strings.join('');
    expect(text).toContain("WHERE status IN ('processing', 'dispatching')");
    expect(text).toContain("WHEN j.status = 'dispatching' THEN 'dispatching'");
    expect(text).toContain(
      "WHEN j.status = 'dispatching' THEN 'indeterminate'",
    );
    expect(text).not.toMatch(/dispatching'\s+THEN 'pending'/);
  });

  it('returns 0 and raises no alert when there are no orphaned jobs', async () => {
    queryRaw.mockResolvedValue([]);
    expect(await service.reclaimOrphaned()).toBe(0);
    expect(captureException).not.toHaveBeenCalled();
  });

  it('raises a Sentry alert for each PERMANENTLY-FAILED orphan, not for re-queued ones', async () => {
    queryRaw.mockResolvedValue([
      row({ id: 'dead', status: 'failed' }),
      row({ id: 'requeued', status: 'pending' }),
    ]);
    await service.reclaimOrphaned();
    // Only the terminally-failed row alerts; the re-queued one will retry.
    expect(captureException).toHaveBeenCalledTimes(1);
    const [err, ctx] = captureException.mock.calls[0] as [
      Error,
      Record<string, unknown>,
    ];
    expect(err).toBeInstanceOf(Error);
    expect(ctx).toMatchObject({ jobId: 'dead', queue: 'imports' });
  });

  it('defaults last_error to the orphan reason in the alert when null', async () => {
    queryRaw.mockResolvedValue([row({ status: 'failed', last_error: null })]);
    await service.reclaimOrphaned();
    const [, ctx] = captureException.mock.calls[0] as [
      Error,
      Record<string, unknown>,
    ];
    // FR-003: the reclaim reason is the lease-expiry error class.
    expect(ctx.last_error).toBe('JOB.LEASE.EXPIRED');
  });

  it('passes a cutoff ~15 minutes in the past as the query parameter', async () => {
    queryRaw.mockResolvedValue([]);
    const before = Date.now();
    await service.reclaimOrphaned();
    // Prisma.sql carries interpolated values (ORPHAN_ERROR string + cutoff Date).
    const sql = queryRaw.mock.calls[0][0] as { values: unknown[] };
    const cutoff = sql.values.find((v) => v instanceof Date) as Date;
    const ageMs = before - cutoff.getTime();
    expect(ageMs).toBeGreaterThanOrEqual(15 * 60 * 1000 - 2000);
    expect(ageMs).toBeLessThanOrEqual(15 * 60 * 1000 + 2000);
  });

  // Feature 76 US-76.2 (BP-BLUEPRINT-0460-AC-001, D3 anchor): the webhook
  // lease worker reclaims a delivery whose first attempt lost its response
  // (lease left IN_FLIGHT and now expired) without minting a second event or
  // delivery identity.
  it('reclaims an expired webhook lease after response loss and keeps one event and delivery identity', async () => {
    const admitted = jest
      .spyOn(webhookAdmission, 'isWebhookFeatureAdmitted')
      .mockReturnValue(true);
    try {
      const prisma = makeWebhookPrisma();
      const now = new Date('2026-11-10T12:00:00Z');
      const secret = `bpwhsec_${Buffer.alloc(32, 9).toString('base64')}`;
      const post = jest
        .fn()
        .mockResolvedValue({ kind: 'response', status: 200 });

      // worker-1 claimed d-1, POSTed, then lost the response; its lease expired.
      prisma.webhook_deliveries.findMany.mockResolvedValue([
        { id: 'd-1', tenant_id: TENANT, status: 'IN_FLIGHT' },
      ]);
      prisma.webhook_deliveries.findFirst.mockResolvedValue({
        id: 'd-1',
        tenant_id: TENANT,
        organization_id: ORG,
        outbox_id: 'evt-1',
        subscription_id: SUB_ID,
        attempt: 2,
      });
      prisma.webhook_subscriptions.findFirst.mockResolvedValue(
        activeSubscription(),
      );
      prisma.webhook_outbox.findFirst.mockResolvedValue({
        id: 'evt-1',
        event_type: 'attendance.marked',
        schema_version: '1',
        occurred_at: new Date('2026-11-10T11:58:00Z'),
        payload: { count: 1 },
      });
      prisma.webhook_signing_keys.findMany.mockResolvedValue([
        { id: 'key-1', state: 'CURRENT', secret_encrypted: `enc(${secret})` },
      ]);

      const processor = new WebhookProcessor(
        prisma as never,
        fakeEncryption as never,
        PUBLIC_RESOLVER,
        post,
      );
      const attempted = await processor.drain('worker-2', 10, now);
      expect(attempted).toBe(1);

      // The claim is conditional on the expired lease of THIS delivery row.
      const claim = prisma.webhook_deliveries.updateMany.mock.calls[0][0];
      expect(claim.where).toEqual({
        id: 'd-1',
        tenant_id: TENANT,
        status: 'IN_FLIGHT',
        lease_expires_at: { lte: now },
      });
      expect(claim.data).toMatchObject({
        status: 'IN_FLIGHT',
        lease_owner: 'worker-2',
        lease_expires_at: new Date(now.getTime() + WEBHOOK_LEASE_MS),
      });

      // No second event or delivery identity is ever minted.
      expect(prisma.webhook_deliveries.create).not.toHaveBeenCalled();
      expect(prisma.webhook_deliveries.createMany).not.toHaveBeenCalled();
      expect(prisma.webhook_outbox.create).not.toHaveBeenCalled();
      expect(prisma.webhook_outbox.createMany).not.toHaveBeenCalled();

      // The retry carries the original event id, signed with the current key.
      expect(post).toHaveBeenCalledTimes(1);
      const sent = post.mock.calls[0][0] as {
        headers: Record<string, string>;
        body: string;
        vettedAddress: string;
      };
      expect(sent.headers['webhook-id']).toBe('evt-1');
      expect(JSON.parse(sent.body).id).toBe('evt-1');
      expect(sent.vettedAddress).toBe('93.184.216.34');
      expect(
        verifyWebhookSignature(
          secret,
          sent.headers,
          sent.body,
          Number(sent.headers['webhook-timestamp']),
        ),
      ).toBe(true);

      // The outcome is written to the same delivery row, only while worker-2
      // still owns the lease, and records the key that signed it.
      const finish = prisma.webhook_deliveries.updateMany.mock.calls[1][0];
      expect(finish.where).toEqual({
        id: 'd-1',
        tenant_id: TENANT,
        organization_id: ORG,
        lease_owner: 'worker-2',
      });
      expect(finish.data).toMatchObject({
        status: 'DELIVERED',
        signing_key_id: 'key-1',
        lease_owner: null,
        lease_expires_at: null,
      });
    } finally {
      admitted.mockRestore();
    }
  });
});
