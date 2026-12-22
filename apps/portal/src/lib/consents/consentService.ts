/**
 * Consent Service - Backend-First Architecture
 * Enforces opt-in checks before messaging
 */

import { backendApi } from "@/lib/api/backendApi";
import { API_OPERATIONS } from '@brightpath/shared/api';

export type MessageChannel = "sms" | "email" | "whatsapp" | "in_app";

export interface ConsentCheck {
  canSend: boolean;
  channel: MessageChannel;
  reason?: string;
  fallbackChannels?: MessageChannel[];
}

export class ConsentService {
  /**
   * Check if user has consented to a channel
   */
  async hasConsent(
    userId: string,
    channel: MessageChannel
  ): Promise<boolean> {
    // A transport/503 failure must reject so callers can render an error/retry
    // state; only a successful `{ opted_in:false }` is an authoritative opt-out.
    void userId;
    const { data } = await backendApi.get<{ opted_in: boolean }>('/consents/check', {
      params: { type: channel }
    });
    return data?.opted_in === true;
  }

  /**
   * Check consent with fallback options
   */
  async checkConsentWithFallback(
    userId: string,
    preferredChannel: MessageChannel,
    _tenantId: string
  ): Promise<ConsentCheck> {
    // Check preferred channel
    const hasPreferred = await this.hasConsent(userId, preferredChannel);
    
    if (hasPreferred) {
      return {
        canSend: true,
        channel: preferredChannel,
      };
    }

    // Get tenant's entitlements for fallback channels
    const fallbackOrder: MessageChannel[] = this.getFallbackOrder(preferredChannel);
    
    for (const fallbackChannel of fallbackOrder) {
      const hasConsent = await this.hasConsent(userId, fallbackChannel);
      if (hasConsent) {
        return {
          canSend: true,
          channel: fallbackChannel,
          reason: `Fallback to ${fallbackChannel} (${preferredChannel} not consented)`,
        };
      }
    }

    return {
      canSend: false,
      channel: preferredChannel,
      reason: "User has not consented to any available messaging channels",
      fallbackChannels: fallbackOrder,
    };
  }

  /**
   * Get fallback channel order
   */
  private getFallbackOrder(preferredChannel: MessageChannel): MessageChannel[] {
    const allChannels: MessageChannel[] = ["whatsapp", "sms", "email", "in_app"];
    
    // Remove preferred channel and return rest in priority order
    return allChannels.filter((ch) => ch !== preferredChannel);
  }

  /**
   * Grant consent for a channel
   */
  async grantConsent(
    userId: string,
    tenantId: string,
    channel: MessageChannel,
    source: string = "user_settings"
  ): Promise<void> {
    // POST /consents → GrantConsentDto { type } only (whitelist +
    // forbidNonWhitelisted). user_id/tenant_id are derived server-side from the
    // JWT; the channel is the consent `type`. Sending the old channel payload
    // (user_id/tenant_id/opted_in/source) tripped forbidNonWhitelisted → 400.
    void userId;
    void tenantId;
    void source;
    await backendApi.post('/consents', { type: channel });
  }

  /**
   * Revoke consent for a channel
   */
  async revokeConsent(
    userId: string,
    channel: MessageChannel
  ): Promise<void> {
    // POST /consents/revoke → RevokeConsentDto { type } only. user_id is derived
    // server-side from the JWT; the channel is the consent `type`. The old
    // { user_id, channel, opted_out_at } payload tripped forbidNonWhitelisted → 400.
    void userId;
    await backendApi.post('/consents/revoke', { type: channel });
  }

  /**
   * Bulk check consents for multiple users
   */
  async bulkCheckConsent(
    userIds: string[],
    channel: MessageChannel
  ): Promise<Map<string, boolean>> {
    if (userIds.length === 0) return new Map();
    // Generated operation, same-origin BFF transport; scope remains server-owned.
    const operation = API_OPERATIONS.ConsentsController_batchCheckConsents;
    const { data } = await backendApi.post<Array<{ user_id: string; opted_in: boolean }>>(
      operation.path.replace(/^\/api\/v1/, ''),
      { userIds, type: channel }
    );

    // The real contract returns one explicit answer for every requested user.
    // A missing/malformed answer is unknown, not an authoritative opt-out.
    if (!Array.isArray(data)) throw new Error('Consent status is not available.');
    const consentMap = new Map<string, boolean>();
    const requested = new Set(userIds);
    for (const record of data) {
      if (!record || typeof record.user_id !== 'string' ||
          !requested.has(record.user_id) || typeof record.opted_in !== 'boolean') {
        throw new Error('Consent status is not available.');
      }
      if (consentMap.has(record.user_id) && consentMap.get(record.user_id) !== record.opted_in) {
        throw new Error('Consent status is not available.');
      }
      consentMap.set(record.user_id, record.opted_in);
    }
    if (consentMap.size !== requested.size) throw new Error('Consent status is not available.');

    return consentMap;
  }
}

export const consentService = new ConsentService();
