// INV-TENANCY-001: binding the first signing key to the new subscription
// names the tenant on the write itself, so the key can only be attached to a
// subscription row of the caller's tenant.
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';
import {
  ACTOR,
  INTENT,
  ORG,
  PUBLIC_RESOLVER,
  SUB_ID,
  TENANT,
  fakeEncryption,
  makeWebhookPrisma,
} from './testing/webhook-prisma.fixture';

const dto = {
  organization_id: ORG,
  url: 'https://hooks.example.org/in',
  events: ['attendance.marked'],
  intent_id: INTENT,
};

function service(rowTenant: string) {
  const prisma = makeWebhookPrisma();
  prisma.webhook_event_types.findMany.mockResolvedValue([
    { event_type: 'attendance.marked' },
  ]);
  const store = scopedRowStore('webhook_subscriptions', [
    { id: SUB_ID, tenant_id: rowTenant, current_key_id: null },
  ]);
  prisma.webhook_subscriptions.create.mockResolvedValue({ id: SUB_ID });
  prisma.webhook_signing_keys.create.mockResolvedValue({
    id: 'key-1',
    created_at: new Date(),
  });
  prisma.webhook_subscriptions.update.mockImplementation(store.update);
  const svc = new IntegrationsWebhooksService(
    prisma as never,
    fakeEncryption as never,
    PUBLIC_RESOLVER,
  );
  return { prisma, store, svc };
}

describe('IntegrationsWebhooksService.create key binding (INV-TENANCY-001)', () => {
  it('binds the key to the caller tenant subscription', async () => {
    const { prisma, store, svc } = service(TENANT);
    await expect(svc.create(TENANT, ACTOR, dto)).resolves.toMatchObject({
      key_id: 'key-1',
    });
    expect(prisma.webhook_subscriptions.update).toHaveBeenCalledWith({
      where: { id: SUB_ID, tenant_id: TENANT },
      data: { current_key_id: 'key-1' },
    });
    expect(store.rows[0].current_key_id).toBe('key-1');
  });

  it('never binds the key to another tenant subscription with the same id', async () => {
    const { store, svc } = service('tenant-foreign');
    await expect(svc.create(TENANT, ACTOR, dto)).rejects.toMatchObject({
      code: 'P2025',
    });
    expect(store.rows[0].current_key_id).toBeNull();
  });
});
