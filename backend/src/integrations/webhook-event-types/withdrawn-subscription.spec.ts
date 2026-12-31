import { Test } from '@nestjs/testing';
import { EncryptionService } from '../../common/encryption.service';
import {
  asPrisma,
  matches,
  type Row,
} from '../../common/testing/in-memory-where';
import { PrismaService } from '../../prisma/prisma.service';
import { WebhookOutboxService } from '../../queues/webhook-outbox.service';
import { assertApprovedEventTypes } from '../integrations-webhooks-ceremony.helper';
import { IntegrationsWebhooksService } from '../integrations-webhooks.service';
import {
  activeSubscription,
  fakeEncryption,
  makeWebhookPrisma,
  ORG,
  TENANT,
} from '../testing/webhook-prisma.fixture';
import * as admission from '../webhook-admission.guard';

it('J197 withdrawn types remain visible but are unavailable for new events and subscriptions', async () => {
  const db = makeWebhookPrisma();
  const eventType = 'attendance.marked';
  const type = {
    event_type: eventType,
    approved_at: new Date(),
    withdrawn_at: new Date(),
  };
  db.webhook_event_types.findFirst.mockImplementation(
    ({ where }: { where: Row }) => (matches(type, where) ? type : null),
  );
  db.webhook_event_types.findMany.mockImplementation(
    ({ where }: { where: Row }) => (matches(type, where) ? [type] : []),
  );
  db.webhook_subscriptions.findMany.mockResolvedValue([
    activeSubscription({
      events: [eventType, 'grades.published'],
      webhook_signing_keys: [],
    }),
  ]);
  const module = await Test.createTestingModule({
    providers: [
      IntegrationsWebhooksService,
      { provide: PrismaService, useValue: db },
      { provide: EncryptionService, useValue: fakeEncryption },
    ],
  }).compile();
  const feature = jest
    .spyOn(admission, 'isWebhookFeatureAdmitted')
    .mockReturnValue(true);
  try {
    const list = await module
      .get(IntegrationsWebhooksService)
      .list(TENANT, { organization_id: ORG });
    expect(list.data[0].withdrawn_events).toEqual([eventType]);
    const tx = asPrisma(db);
    await expect(assertApprovedEventTypes(tx, [eventType])).rejects.toThrow();
    await expect(
      new WebhookOutboxService().enqueue(tx, {
        tenantId: TENANT,
        organizationId: ORG,
        eventType,
        data: {},
      }),
    ).rejects.toThrow('Event type is not approved');
    expect(db.webhook_outbox.create).not.toHaveBeenCalled();
    expect(db.webhook_deliveries.createMany).not.toHaveBeenCalled();
    expect(db.webhook_deliveries.updateMany).not.toHaveBeenCalled();
  } finally {
    feature.mockRestore();
    await module.close();
  }
});
