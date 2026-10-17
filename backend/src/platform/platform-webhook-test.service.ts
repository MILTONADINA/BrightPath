import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { assertSafeFetchUrl } from '../common/ssrf-guard';

/** One configured outgoing webhook (mirrors the portal WebhookConfig shape). */
interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  events: string[];
  secret?: string;
  is_active: boolean;
  last_triggered_at?: string;
  last_status?: 'success' | 'failed';
  failure_count: number;
  created_at: string;
}

/** Outcome of a real webhook delivery probe. */
export interface WebhookTestResult {
  // Connection-test envelope: this is report data (HTTP 200 from our API), not
  // an upstream HTTP error. `ok` reflects whether the webhook itself answered 2xx.
  ok: boolean;
  status?: number;
  latencyMs: number;
  error?: string;
}

const WEBHOOK_TEST_TIMEOUT_MS = 5000;
const SETTINGS_KEY = 'webhooks';

/**
 * Server-side webhook delivery test.
 *
 * The portal's "Test" button previously faked a 200 OK without ever calling the
 * URL, giving platform admins false confidence in broken integrations. This
 * service performs a REAL signed POST to the configured URL and returns the
 * true HTTP status / latency / error.
 *
 * It must run server-side (not in the browser) both to avoid CORS and —
 * critically — to centralise SSRF defences: webhook URLs are arbitrary
 * admin-supplied values, so every probe is gated by assertSafeFetchUrl (https
 * only; blocks loopback / RFC1918 / link-local / metadata after DNS
 * resolution) before any network call, and capped by a short timeout with
 * redirects disabled.
 */
@Injectable()
export class PlatformWebhookTestService {
  private readonly logger = new Logger(PlatformWebhookTestService.name);

  constructor(private readonly settingsJson: PlatformSettingsJsonService) {}

  /**
   * Test the webhook with the given id for the caller's tenant. The webhook is
   * looked up only inside this tenant's stored config (tenant-scoped — never
   * trusts a client-supplied URL), then probed and its last_status /
   * last_triggered_at persisted.
   */
  async testWebhook(
    tenantId: string | null,
    webhookId: string,
  ): Promise<WebhookTestResult> {
    const webhooks =
      (await this.settingsJson.getValue<WebhookConfig[]>(
        tenantId,
        SETTINGS_KEY,
      )) ?? [];
    const webhook = webhooks.find((w) => w.id === webhookId);
    if (!webhook) {
      throw new NotFoundException('Webhook not found');
    }

    const result = await this.probe(webhook);
    await this.persistOutcome(tenantId, webhooks, webhook.id, result);
    return result;
  }

  /** Perform the SSRF-guarded, timed, signed POST and report the real outcome. */
  private async probe(webhook: WebhookConfig): Promise<WebhookTestResult> {
    const startedAt = Date.now();
    try {
      await assertSafeFetchUrl(webhook.url);
    } catch (err: unknown) {
      this.logger.warn(
        `Webhook ${webhook.id} URL rejected (SSRF guard): ${(err as Error).message}`,
      );
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: 'Blocked URL: not a public https endpoint',
      };
    }

    const body = JSON.stringify({
      event: 'webhook.test',
      webhook_id: webhook.id,
      delivery_id: randomUUID(),
      timestamp: new Date().toISOString(),
    });
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'user-agent': 'BrightPath-Webhooks/1.0',
      'x-brightpath-event': 'webhook.test',
    };
    if (webhook.secret) {
      headers['x-brightpath-signature'] =
        `sha256=${createHmac('sha256', webhook.secret).update(body).digest('hex')}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), WEBHOOK_TEST_TIMEOUT_MS);
    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers,
        body,
        redirect: 'manual', // do not follow redirects (SSRF re-target defence)
        signal: controller.signal,
      });
      return {
        ok: response.ok,
        status: response.status,
        latencyMs: Date.now() - startedAt,
        error: response.ok
          ? undefined
          : `Webhook responded with ${response.status}`,
      };
    } catch (err: unknown) {
      const message =
        (err as Error)?.name === 'AbortError'
          ? `No response within ${WEBHOOK_TEST_TIMEOUT_MS}ms`
          : 'Connection failed: unable to reach webhook URL';
      this.logger.warn(`Webhook ${webhook.id} test failed: ${message}`);
      return { ok: false, latencyMs: Date.now() - startedAt, error: message };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Persist last_status / last_triggered_at and bump failure_count on failure. */
  private async persistOutcome(
    tenantId: string | null,
    webhooks: WebhookConfig[],
    webhookId: string,
    result: WebhookTestResult,
  ): Promise<void> {
    const next = webhooks.map((w) =>
      w.id === webhookId
        ? {
            ...w,
            last_status: result.ok ? ('success' as const) : ('failed' as const),
            last_triggered_at: new Date().toISOString(),
            failure_count: result.ok ? 0 : (w.failure_count ?? 0) + 1,
          }
        : w,
    );
    await this.settingsJson.setValue(tenantId, SETTINGS_KEY, next);
  }
}
