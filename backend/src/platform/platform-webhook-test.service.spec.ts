import { NotFoundException } from '@nestjs/common';
import { PlatformWebhookTestService } from './platform-webhook-test.service';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import * as ssrf from '../common/ssrf-guard';

jest.mock('../common/ssrf-guard', () => ({
  assertSafeFetchUrl: jest.fn(),
}));

describe('PlatformWebhookTestService', () => {
  let service: PlatformWebhookTestService;
  let settingsJson: { getValue: jest.Mock; setValue: jest.Mock };
  const assertSafeFetchUrl = ssrf.assertSafeFetchUrl as jest.Mock;
  const fetchMock = jest.fn();

  const webhook = {
    id: 'wh-1',
    name: 'Slack',
    url: 'https://hooks.example.com/abc',
    events: ['student.created'],
    secret: 'shh',
    is_active: true,
    failure_count: 0,
    created_at: '2026-01-01T00:00:00.000Z',
  };

  beforeEach(() => {
    settingsJson = { getValue: jest.fn(), setValue: jest.fn() };
    service = new PlatformWebhookTestService(
      settingsJson as unknown as PlatformSettingsJsonService,
    );
    assertSafeFetchUrl.mockReset().mockResolvedValue(new URL(webhook.url));
    fetchMock.mockReset();
    (global as { fetch: unknown }).fetch = fetchMock;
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
    fetchMock.mockResolvedValue({ ok: true, status: 200 });

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(result.ok).toBe(true);
    expect(result.status).toBe(200);
    expect(assertSafeFetchUrl).toHaveBeenCalledWith(webhook.url);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.redirect).toBe('manual');
    expect(init.headers['x-brightpath-signature']).toMatch(/^sha256=/);
    // persisted outcome resets failure_count and records success
    const [, , saved] = settingsJson.setValue.mock.calls[0];
    expect(saved[0].last_status).toBe('success');
    expect(saved[0].failure_count).toBe(0);
    expect(saved[0].last_triggered_at).toBeDefined();
  });

  it('omits the signature header when no secret is configured', async () => {
    settingsJson.getValue.mockResolvedValue([
      { ...webhook, secret: undefined },
    ]);
    fetchMock.mockResolvedValue({ ok: true, status: 204 });
    await service.testWebhook('t-1', 'wh-1');
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['x-brightpath-signature']).toBeUndefined();
  });

  it('reports a non-2xx response as failure and bumps failure_count', async () => {
    settingsJson.getValue.mockResolvedValue([{ ...webhook, failure_count: 1 }]);
    fetchMock.mockResolvedValue({ ok: false, status: 502 });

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
    assertSafeFetchUrl.mockRejectedValue(new Error('Blocked URL: private'));

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Blocked URL');
    const [, , saved] = settingsJson.setValue.mock.calls[0];
    expect(saved[0].last_status).toBe('failed');
  });

  it('reports a timeout (AbortError) as a failure', async () => {
    settingsJson.getValue.mockResolvedValue([webhook]);
    const abortErr = Object.assign(new Error('aborted'), {
      name: 'AbortError',
    });
    fetchMock.mockRejectedValue(abortErr);

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(result.ok).toBe(false);
    expect(result.error).toContain('No response within');
  });

  it('reports a connection error as a failure', async () => {
    settingsJson.getValue.mockResolvedValue([webhook]);
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await service.testWebhook('t-1', 'wh-1');

    expect(result.ok).toBe(false);
    expect(result.error).toContain('Connection failed');
  });
});
