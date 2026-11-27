import { NotFoundException } from '@nestjs/common';
import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  WEBHOOK_ADMITTED_ROWS,
  WebhookAdmissionGuard,
  isWebhookFeatureAdmitted,
} from './webhook-admission.guard';
import { WEBHOOK_ROUTE_GUARDS } from './webhook-route-guards';
import { IntegrationsWebhooksController } from './integrations-webhooks.controller';
import { ProviderWebhookDeliveryController } from '../queues/provider-webhook-delivery.controller';
import { ProviderSandboxRecordsController } from '../queues/provider-sandbox-records.controller';
import { WebhookOutboxService } from '../queues/webhook-outbox.service';
import { WebhookProcessor } from '../queues/processors/webhook.processor';
import {
  makeWebhookPrisma,
  fakeEncryption,
  TENANT,
  ORG,
} from './testing/webhook-prisma.fixture';

describe('FR-001 webhook features are unavailable at the authoritative server boundary', () => {
  it('FR-001 BP-BLUEPRINT-0459-001: admits no webhook row in any profile (O-76-1)', () => {
    expect(WEBHOOK_ADMITTED_ROWS).toEqual([]);
    expect(isWebhookFeatureAdmitted()).toBe(false);
    expect(isWebhookFeatureAdmitted(['BP-BLUEPRINT-0459-001'])).toBe(true);
  });

  it('FR-001 BP-BLUEPRINT-0459-001: answers 404 RELEASE.OPERATION.DISABLED with no identifiers', () => {
    try {
      new WebhookAdmissionGuard().canActivate();
      throw new Error('admitted');
    } catch (err) {
      expect(err).toBeInstanceOf(NotFoundException);
      expect((err as NotFoundException).getResponse()).toEqual({
        statusCode: 404,
        code: 'RELEASE.OPERATION.DISABLED',
        message: 'Not found',
      });
    }
  });

  it.each([
    ['IntegrationsWebhooksController', IntegrationsWebhooksController],
    ['ProviderWebhookDeliveryController', ProviderWebhookDeliveryController],
    ['ProviderSandboxRecordsController', ProviderSandboxRecordsController],
  ])(
    'FR-001 BP-BLUEPRINT-0459-001: %s runs the admission gate first, before authentication',
    (_name, controller) => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        controller,
      ) as unknown[];
      expect(guards[0]).toBe(WebhookAdmissionGuard);
      expect(guards).toEqual([...WEBHOOK_ROUTE_GUARDS]);
    },
  );

  it('FR-001 BP-BLUEPRINT-0459-001: refuses to enqueue a delivery effect while unadmitted', async () => {
    const prisma = makeWebhookPrisma();
    await expect(
      new WebhookOutboxService().enqueue(prisma as never, {
        tenantId: TENANT,
        organizationId: ORG,
        eventType: 'attendance.marked',
        data: {},
      }),
    ).rejects.toMatchObject({ code: 'WEBHOOK.OPERATION.NOT_ADMITTED' });
    expect(prisma.webhook_outbox.create).not.toHaveBeenCalled();
  });

  it('FR-001 BP-BLUEPRINT-0459-001: the worker drains nothing while unadmitted (kill switch)', async () => {
    const prisma = makeWebhookPrisma();
    const worker = new WebhookProcessor(
      prisma as never,
      fakeEncryption as never,
    );
    await expect(worker.drain('w1')).resolves.toBe(0);
    expect(prisma.webhook_deliveries.findMany).not.toHaveBeenCalled();
  });
});
