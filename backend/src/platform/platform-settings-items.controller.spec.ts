import { PlatformSettingsItemsController } from './platform-settings-items.controller';
import { PlatformSettingsJsonService } from './platform-settings-json.service';

describe('PlatformSettingsItemsController global scope', () => {
  const settings = {
    upsertArrayItem: jest.fn().mockResolvedValue({ success: true }),
    deleteArrayItem: jest.fn().mockResolvedValue({ success: true }),
  };
  const controller = new PlatformSettingsItemsController(
    settings as unknown as PlatformSettingsJsonService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('preserves null-tenant platform administrators for atomic array writes', async () => {
    const request = { user: { sub: 'global-admin', tenant_id: null } } as never;

    await controller.upsertItem(
      'webhooks',
      'webhook-1',
      { item: { id: 'webhook-1' } },
      request,
    );
    await controller.deleteItem('webhooks', 'webhook-1', request);

    expect(settings.upsertArrayItem).toHaveBeenCalledWith(
      null,
      'webhooks',
      'webhook-1',
      { id: 'webhook-1' },
    );
    expect(settings.deleteArrayItem).toHaveBeenCalledWith(
      null,
      'webhooks',
      'webhook-1',
    );
  });
});
