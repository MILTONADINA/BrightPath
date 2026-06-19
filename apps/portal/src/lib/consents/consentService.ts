/**
 * Consent Service - Backend-First Architecture
 * Enforces opt-in checks before messaging
 */

import { backendApi } from "@/lib/api/backendApi";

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
    try {
      // GET /consents/check reads @Query('type') and derives the user from the
      // JWT (req.user.sub) — the old { userId, channel } params were both wrong
      // (userId ignored, channel never read), so every check returned false and
      // MessageComposer treated all channels as not-consented. The channel IS
      // the consent `type` (see grantConsent).
      void userId;
      const { data } = await backendApi.get<{ opted_in: boolean }>('/consents/check', {
        params: { type: channel }
      });
      return data?.opted_in === true;
    } catch {
      return false;
    }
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
    // POST /consents → GrantConsentDto { type, version? } only (whitelist +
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
    // BatchCheckConsentsDto whitelists { userIds, type } — the channel is the
    // consent `type`; the old { userIds, channel } payload tripped
    // forbidNonWhitelisted → 400.
    const { data } = await backendApi.post<Array<{ user_id: string; opted_in: boolean }>>(
      '/consents/bulk-check',
      { userIds, type: channel }
    );

    const consentMap = new Map<string, boolean>();
    
    data?.forEach((record) => {
      consentMap.set(record.user_id, record.opted_in);
    });

    // Users not in response are assumed to not have consented
    userIds.forEach((id) => {
      if (!consentMap.has(id)) {
        consentMap.set(id, false);
      }
    });

    return consentMap;
  }
}

export const consentService = new ConsentService();
