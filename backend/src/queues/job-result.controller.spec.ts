import { Test } from '@nestjs/testing';
import { APP_ROLES } from '../auth/app-roles';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { JobResultController } from './job-result.controller';
import { JobResultService } from './job-result.service';
import {
  WEBHOOK_RETRY_POLICY,
  WEBHOOK_SIGNATURE_CONTRACT,
  classifyAttempt,
  nextAttemptAt,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import {
  ORG,
  SUB_ID,
  TENANT,
  activeSubscription,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';
import { ProviderWebhookDeliveryController } from './provider-webhook-delivery.controller';
import { ProviderWebhookDeliveryService } from './provider-webhook-delivery.service';

describe('JobResultController', () => {
  const getReportResult = jest.fn();
  let controller: JobResultController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [JobResultController],
      providers: [{ provide: JobResultService, useValue: { getReportResult } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(JobResultController);
  });

  it('returns the tenant-scoped job result unchanged', async () => {
    const tagged = {
      jobId: '2a75ad8c-d333-4ec8-85c3-c100911d987f',
      status: 'completed',
      result: { count: 0, urls: [], files: [] },
      error: null,
    };
    getReportResult.mockResolvedValue(tagged);
    const request = {
      user: { sub: 'user-r101', tenant_id: 'tenant-r101' },
      userRoles: [APP_ROLES.TEACHER],
    } as never;

    await expect(controller.getResult(tagged.jobId, request)).resolves.toBe(
      tagged,
    );
    expect(getReportResult).toHaveBeenCalledWith(
      tagged.jobId,
      'tenant-r101',
      'user-r101',
      [APP_ROLES.TEACHER],
    );
  });

  it.each([APP_ROLES.DEPUTY_ACADEMICS, APP_ROLES.DIRECTOR_OF_STUDIES])(
    'admits %s to poll an authorized report-card job',
    (role) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        JobResultController.prototype.getResult,
      );
      expect(roles).toContain(role);
    },
  );

  it('propagates retrieval failures instead of fabricating an empty result', async () => {
    getReportResult.mockRejectedValue(new Error('result lookup failed R101'));
    await expect(
      controller.getResult('2a75ad8c-d333-4ec8-85c3-c100911d987f', {
        user: { sub: 'user-r101', tenant_id: 'tenant-r101' },
      } as never),
    ).rejects.toThrow('result lookup failed R101');
  });

  // Feature 76 US-76.2 (BP-BLUEPRINT-0460-AC-001, D4 anchor): delivery
  // history is redacted, tenant- and school-scoped, bounded, and each row
  // carries the status class that the published retry semantics act on plus
  // the signing key current at its attempt.
  it('reports webhook delivery history with the published retry semantics and current signing key', async () => {
    const prisma = makeWebhookPrisma();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue(
      activeSubscription({ current_key_id: 'key-2' }),
    );
    const retryAt = new Date('2026-11-10T12:05:00Z');
    const outbox = { event_type: 'attendance.marked' };
    prisma.webhook_deliveries.findMany.mockResolvedValue([
      {
        id: 'd-1',
        outbox_id: 'evt-1',
        attempt: 1,
        status: 'DELIVERED',
        last_status_class: '2xx',
        indeterminate: false,
        latency_ms: 120,
        next_attempt_at: null,
        signing_key_id: 'key-2',
        webhook_outbox: outbox,
      },
      {
        id: 'd-2',
        outbox_id: 'evt-2',
        attempt: 2,
        status: 'PENDING',
        last_status_class: '5xx',
        indeterminate: false,
        latency_ms: 300,
        next_attempt_at: retryAt,
        signing_key_id: 'key-2',
        webhook_outbox: outbox,
      },
      {
        id: 'd-3',
        outbox_id: 'evt-3',
        attempt: 3,
        status: 'PENDING',
        last_status_class: 'timeout',
        indeterminate: true,
        latency_ms: 5000,
        next_attempt_at: retryAt,
        signing_key_id: 'key-2',
        webhook_outbox: outbox,
      },
      {
        id: 'd-4',
        outbox_id: 'evt-4',
        attempt: 1,
        status: 'FAILED',
        last_status_class: '3xx',
        indeterminate: false,
        latency_ms: 80,
        next_attempt_at: null,
        signing_key_id: 'key-2',
        webhook_outbox: outbox,
      },
    ]);
    const historyController = new ProviderWebhookDeliveryController(
      new ProviderWebhookDeliveryService(prisma as never),
    );

    const page = await historyController.history(
      SUB_ID,
      { organization_id: ORG, limit: 100 } as never,
      { user: { sub: 'u-1', tenant_id: TENANT } } as never,
    );

    // Tenant and school predicates on both the subscription and the history.
    expect(
      prisma.webhook_subscriptions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: SUB_ID,
      tenant_id: TENANT,
      organization_id: ORG,
    });
    const query = prisma.webhook_deliveries.findMany.mock.calls[0][0];
    expect(query.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      subscription_id: SUB_ID,
    });
    expect(query.take).toBe(101); // bounded at 100 per page (+1 look-ahead)
    expect(page.next_cursor).toBeNull();

    // Each row's status matches the published semantics for its class.
    expect(
      page.data.map((r) => [
        r.delivery_id,
        r.event_id,
        r.status,
        r.status_class,
      ]),
    ).toEqual([
      ['d-1', 'evt-1', 'DELIVERED', '2xx'],
      ['d-2', 'evt-2', 'PENDING', '5xx'],
      ['d-3', 'evt-3', 'PENDING', 'timeout'],
      ['d-4', 'evt-4', 'FAILED', '3xx'],
    ]);
    expect(classifyAttempt({ kind: 'response', status: 200 })).toBe(
      'DELIVERED',
    );
    expect(classifyAttempt({ kind: 'response', status: 503 })).toBe('RETRY');
    expect(classifyAttempt({ kind: 'timeout' })).toBe('INDETERMINATE');
    expect(classifyAttempt({ kind: 'response', status: 302 })).toBe('STOP');
    expect(page.data[2].indeterminate).toBe(true);
    expect(page.data[1].next_attempt_at).toBe(retryAt.toISOString());
    expect(page.data[3].next_attempt_at).toBeNull();
    expect(WEBHOOK_RETRY_POLICY.maxAttempts).toBe(8);
    expect(nextAttemptAt(WEBHOOK_RETRY_POLICY.maxAttempts, retryAt)).toBeNull();

    // The current signing key is reported; payloads, URLs and secrets are not.
    expect(page.data.every((r) => r.signing_key_id === 'key-2')).toBe(true);
    expect(WEBHOOK_SIGNATURE_CONTRACT.algorithm).toBe('HMAC-SHA256');
    const serialized = JSON.stringify(page);
    expect(serialized).not.toMatch(
      /hooks\.example\.org|token=private|bpwhsec_|secret/,
    );
  });
});
