import { PlatformWebhookTestService } from './platform-webhook-test.service';
import * as transport from '../queues/provider-webhook-delivery.helper';

jest.mock('../queues/provider-webhook-delivery.helper', () => ({
  resolveAndVet: jest.fn(),
  pinnedHttpsPost: jest.fn(),
  systemWebhookResolver: jest.fn(),
}));

const resolveAndVet = transport.resolveAndVet as jest.Mock;
const pinnedHttpsPost = transport.pinnedHttpsPost as jest.Mock;

const KEY_SECRET = 'whsec-test-' + 'probe-key';
const URL_A = 'https://hooks.example.com/a';

function config(overrides: Record<string, unknown> = {}) {
  return {
    id: 'wh-a',
    name: 'Slack',
    url: URL_A,
    events: ['student.created'],
    is_active: true,
    failure_count: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function serviceWith(webhooks: unknown[]) {
  const settingsJson = {
    getValue: jest.fn(async () => webhooks),
    setValue: jest.fn(async () => undefined),
  };
  const prisma = {
    webhook_subscriptions: {
      findFirst: jest.fn(async () => ({
        id: 'sub-1',
        organization_id: 'org-1',
      })),
    },
    webhook_signing_keys: {
      findFirst: jest.fn(async () => ({
        secret_encrypted: `enc(${KEY_SECRET})`,
      })),
    },
  };
  const encryption = {
    decrypt: jest.fn((value: string) => value.replace(/^enc\((.*)\)$/, '$1')),
  };
  const service = new PlatformWebhookTestService(
    settingsJson as never,
    prisma as never,
    encryption as never,
  );
  return { service, settingsJson };
}

describe('PlatformWebhookTestService outcome persistence', () => {
  beforeEach(() => {
    resolveAndVet.mockReset().mockResolvedValue({
      allow: true,
      hostname: 'hooks.example.com',
      vettedAddress: '93.184.216.34',
      family: 4,
    });
    pinnedHttpsPost.mockReset();
  });

  it('records the outcome on the probed webhook and leaves its siblings as stored', async () => {
    const target = config({ id: 'wh-a', failure_count: 4 });
    const sibling = config({ id: 'wh-b', url: 'https://hooks.example.com/b' });
    const { service, settingsJson } = serviceWith([target, sibling]);
    pinnedHttpsPost.mockResolvedValue({ kind: 'response', status: 200 });

    const result = await service.testWebhook('t-1', 'wh-a');

    expect(result).toMatchObject({ ok: true, status: 200 });
    const [, key, saved] = settingsJson.setValue.mock.calls[0] as [
      string,
      string,
      Array<Record<string, unknown>>,
    ];
    expect(key).toBe('webhooks');
    expect(saved).toHaveLength(2);
    expect(saved[0]).toMatchObject({ id: 'wh-a', last_status: 'success' });
    expect(saved[0].failure_count).toBe(0);
    // An untouched sibling keeps its stored value (no status, no bumped count).
    expect(saved[1]).toBe(sibling);
    expect(saved[1]).not.toHaveProperty('last_status');
    expect(saved[1].failure_count).toBe(0);
  });

  it('starts the failure count at one when the stored webhook has none', async () => {
    const withoutCount = config({ id: 'wh-a' });
    delete (withoutCount as Record<string, unknown>).failure_count;
    const { service, settingsJson } = serviceWith([withoutCount]);
    pinnedHttpsPost.mockResolvedValue({ kind: 'response', status: 503 });

    const result = await service.testWebhook('t-1', 'wh-a');

    expect(result).toMatchObject({ ok: false, status: 503 });
    const [, , saved] = settingsJson.setValue.mock.calls[0] as [
      string,
      string,
      Array<Record<string, unknown>>,
    ];
    expect(saved[0]).toMatchObject({ id: 'wh-a', last_status: 'failed' });
    expect(saved[0].failure_count).toBe(1);
  });
});

describe('PlatformWebhookTestService module graph', () => {
  type ServiceModule = typeof import('./platform-webhook-test.service');

  /** Loads the service when its dependency modules export no class. */
  function loadWithoutDependencyClasses(): ServiceModule {
    let mod!: ServiceModule;
    jest.isolateModules(() => {
      jest.doMock('./platform-settings-json.service', () => ({
        PlatformSettingsJsonService: undefined,
      }));
      jest.doMock('../prisma/prisma.service', () => ({
        PrismaService: undefined,
      }));
      jest.doMock('../common/encryption.service', () => ({
        EncryptionService: undefined,
      }));
      mod = require('./platform-webhook-test.service') as ServiceModule;
    });
    return mod;
  }

  afterEach(() => {
    jest.dontMock('./platform-settings-json.service');
    jest.dontMock('../prisma/prisma.service');
    jest.dontMock('../common/encryption.service');
  });

  it('still decorates and constructs when the dependency classes are absent (metadata falls back to Object)', async () => {
    const mod = loadWithoutDependencyClasses();
    expect(
      Reflect.getMetadata('design:paramtypes', mod.PlatformWebhookTestService),
    ).toEqual([Object, Object, Object]);

    const settingsJson = {
      getValue: jest.fn(async () => []),
      setValue: jest.fn(),
    };
    const service = new mod.PlatformWebhookTestService(
      settingsJson as never,
      {} as never,
      {} as never,
    );
    // The isolated module graph has its own Nest copy, so the rejection is
    // identified by its behaviour, not by class identity.
    await expect(service.testWebhook('t-1', 'unknown')).rejects.toMatchObject({
      message: 'Webhook not found',
    });
    expect(settingsJson.setValue).not.toHaveBeenCalled();
  });
});
