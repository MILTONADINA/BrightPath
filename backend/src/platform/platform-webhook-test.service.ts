import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { currentWebhookSigningSecret } from './platform-webhook-signing-key.helper';
import {
  pinnedHttpsPost,
  resolveAndVet,
  systemWebhookResolver,
} from '../queues/provider-webhook-delivery.helper';

/** One configured outgoing webhook (mirrors the portal WebhookConfig shape). */
interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  events: string[];
  /** Legacy plaintext field: never read. Migration step 2 relocates it. */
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
  /** Feature 76 FR-007: a timeout is indeterminate, never a definite failure. */
  indeterminate?: boolean;
}

const WEBHOOK_TEST_TIMEOUT_MS = 5000;
const SETTINGS_KEY = 'webhooks';
/**
 * Server-side webhook delivery test.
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

  constructor(
    private readonly settingsJson: PlatformSettingsJsonService,
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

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

    const secret = await currentWebhookSigningSecret(
      this.prisma,
      this.encryption,
      tenantId,
      webhook.url,
    );
    const result = await this.probe(webhook, secret);
    await this.persistOutcome(tenantId, webhooks, webhook.id, result);
    return result;
  }

  /**
   * Perform the SSRF-guarded, timed, signed POST and report the real outcome.
   * Feature 76 FR-004: the host is resolved and vetted for this probe, and the
   * connection is pinned to the vetted address (no re-resolution, so no
   * DNS-rebinding window); redirects are never followed. A timeout is
   * reported as indeterminate, not as a definite failure (FR-007).
   */
  private async probe(
    webhook: WebhookConfig,
    secret: string | null,
  ): Promise<WebhookTestResult> {
    const startedAt = Date.now();
    const decision = await resolveAndVet(
      webhook.url,
      systemWebhookResolver,
      false,
      startedAt + WEBHOOK_TEST_TIMEOUT_MS,
    );
    if (!decision.allow) {
      this.logger.warn(
        `Webhook ${webhook.id} URL rejected (SSRF guard): ${decision.reason}`,
      );
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: 'Blocked URL: not a public https endpoint',
      };
    }
    if (!secret) {
      // No CURRENT key row: the stored plaintext was not migrated (or was
      // rotated away), and the probe never signs with the settings JSON.
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: 'No signing key: migrate or rotate this webhook secret first',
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
    headers['x-brightpath-signature'] =
      `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

    const result = await pinnedHttpsPost({
      url: new URL(webhook.url),
      vettedAddress: decision.vettedAddress,
      family: decision.family,
      headers,
      body,
      timeoutMs: WEBHOOK_TEST_TIMEOUT_MS,
      deadlineAt: startedAt + WEBHOOK_TEST_TIMEOUT_MS,
    });
    const latencyMs = Date.now() - startedAt;
    if (result.kind === 'response') {
      const ok = result.status >= 200 && result.status < 300;
      return {
        ok,
        status: result.status,
        latencyMs,
        error: ok ? undefined : `Webhook responded with ${result.status}`,
      };
    }
    const message =
      result.kind === 'timeout'
        ? `No response within ${WEBHOOK_TEST_TIMEOUT_MS}ms (outcome indeterminate)`
        : 'Connection failed: unable to reach webhook URL';
    this.logger.warn(`Webhook ${webhook.id} test failed: ${message}`);
    return {
      ok: false,
      latencyMs,
      error: message,
      ...(result.kind === 'timeout' ? { indeterminate: true } : {}),
    };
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
