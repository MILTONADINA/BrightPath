import { NotFoundException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { PlatformWebhookTestService } from './platform-webhook-test.service';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import * as transport from '../queues/provider-webhook-delivery.helper';

jest.mock('../queues/provider-webhook-delivery.helper', () => ({
  resolveAndVet: jest.fn(),
  pinnedHttpsPost: jest.fn(),
  systemWebhookResolver: jest.fn(),
}));

const KEY_SECRET = 'whsec-test-' + 'probe-key';
const LEGACY_SETTINGS_SECRET = 'whsec-test-' + 'leftover-settings';

describe('PlatformWebhookTestService', () => {
  let service: PlatformWebhookTestService;
  let settingsJson: { getValue: jest.Mock; setValue: jest.Mock };
  let prisma: {
    webhook_subscriptions: { findFirst: jest.Mock };
    webhook_signing_keys: { findFirst: jest.Mock };
  };
  let encryption: { decrypt: jest.Mock };
  const resolveAndVet = transport.resolveAndVet as jest.Mock;
  const fetchMock = transport.pinnedHttpsPost as jest.Mock;

  const webhook = {
    id: 'wh-1',
    name: 'Slack',
    url: 'https://hooks.example.com/abc',
    events: ['student.created'],
    secret: LEGACY_SETTINGS_SECRET,
    is_active: true,
    failure_count: 0,
    created_at: '2026-01-01T00:00:00.000Z',
  };

  beforeEach(() => {
    settingsJson = { getValue: jest.fn(), setValue: jest.fn() };
    prisma = {
      webhook_subscriptions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'sub-1', organization_id: 'org-1' }),
      },
      webhook_signing_keys: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ secret_encrypted: `enc(${KEY_SECRET})` }),
      },
    };
    encryption = {
      decrypt: jest.fn((value: string) => value.replace(/^enc\((.*)\)$/, '$1')),
    };
    service = new PlatformWebhookTestService(
      settingsJson as unknown as PlatformSettingsJsonService,
      prisma as unknown as PrismaService,
      encryption as unknown as EncryptionService,
    );
    resolveAndVet.mockReset().mockResolvedValue({
      allow: true,
      hostname: 'hooks.example.com',
      vettedAddress: '93.184.216.34',
      family: 4,
    });
    fetchMock.mockReset();
  });

  it('throws NotFound when the webhook id is not in the tenant config', async () => {
    settingsJson.getValue.mockResolvedValue([{ ...webhook, id: 'other' }]);
    await expect(service.testWebhook('t-1', 'wh-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('treats an absent settings value as no webhooks (NotFound)', async () => {
    settingsJson.getValue.mockResolvedValue(null);
    await expect(service.testWebhook('t-1', 'wh-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('signs the payload and reports a real 2xx as success, resetting failure_count', async () => {
    settingsJson.getValue.mockResolvedValue([{ ...webhook, failure_count: 3 }]);
    fetchMock.mockResolvedValue({ kind: 'response', status: 200 });

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(resolveAndVet).toHaveBeenCalledWith(
      webhook.url,
      expect.any(Function),
      false,
    );
    const [init] = fetchMock.mock.calls[0];
    // Feature 76 FR-004: the connection is pinned to the address vetted for this probe.
    expect(init.vettedAddress).toBe('93.184.216.34');
    expect(init.headers['x-brightpath-signature']).toMatch(/^sha256=/);
    // Migration step 2: the signature comes from the decrypted key row; a
    // leftover plaintext `secret` in the settings JSON is never used.
    const fromKey = `sha256=${createHmac('sha256', KEY_SECRET).update(String(init.body)).digest('hex')}`;
    const fromSettings = `sha256=${createHmac('sha256', LEGACY_SETTINGS_SECRET).update(String(init.body)).digest('hex')}`;
    expect(init.headers['x-brightpath-signature']).toBe(fromKey);
    expect(init.headers['x-brightpath-signature']).not.toBe(fromSettings);
    // persisted outcome resets failure_count and records success
    const [, , saved] = settingsJson.setValue.mock.calls[0];
    expect(saved[0].last_status).toBe('success');
    expect(saved[0].failure_count).toBe(0);
    expect(saved[0].last_triggered_at).toBeDefined();
  });

  it('refuses to probe, and never signs, when there is no CURRENT key row', async () => {
    settingsJson.getValue.mockResolvedValue([webhook]);
    prisma.webhook_signing_keys.findFirst.mockResolvedValue(null);
    fetchMock.mockResolvedValue({ kind: 'response', status: 204 });

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.error).toContain('No signing key');
    expect(encryption.decrypt).not.toHaveBeenCalled();
  });

  it('reports a non-2xx response as failure and bumps failure_count', async () => {
    settingsJson.getValue.mockResolvedValue([{ ...webhook, failure_count: 1 }]);
    fetchMock.mockResolvedValue({ kind: 'response', status: 502 });

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(result.ok).toBe(false);
    expect(result.status).toBe(502);
    expect(result.error).toContain('502');
    const [, , saved] = settingsJson.setValue.mock.calls[0];
    expect(saved[0].last_status).toBe('failed');
    expect(saved[0].failure_count).toBe(2);
  });

  it('does NOT call fetch when the SSRF guard rejects the URL', async () => {
    settingsJson.getValue.mockResolvedValue([webhook]);
    resolveAndVet.mockResolvedValue({
      allow: false,
      reason: 'non_public_address',
    });

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Blocked URL');
    const [, , saved] = settingsJson.setValue.mock.calls[0];
    expect(saved[0].last_status).toBe('failed');
  });

  it('reports a timeout as indeterminate, not a definite failure (feature 76 FR-007)', async () => {
    settingsJson.getValue.mockResolvedValue([webhook]);
    fetchMock.mockResolvedValue({ kind: 'timeout' });

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(result.ok).toBe(false);
    expect(result.indeterminate).toBe(true);
    expect(result.error).toContain('No response within');
  });

  it('reports a connection error as a failure', async () => {
    settingsJson.getValue.mockResolvedValue([webhook]);
    fetchMock.mockResolvedValue({ kind: 'connection_error' });

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(result.ok).toBe(false);
    expect(result.error).toContain('Connection failed');
  });
});
