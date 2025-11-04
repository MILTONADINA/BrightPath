/**
 * Consent Service
 * Enforces opt-in checks before messaging
 */

import { supabase } from "@/integrations/supabase/client.ts";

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
    const { data } = await supabase
      .from("consents")
      .select("opted_in")
      .eq("user_id", userId)
      .eq("channel", channel)
      .maybeSingle();

    return data?.opted_in === true;
  }

  /**
   * Check consent with fallback options
   */
  async checkConsentWithFallback(
    userId: string,
    preferredChannel: MessageChannel,
    tenantId: string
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
    await supabase.from("consents").upsert({
      user_id: userId,
      tenant_id: tenantId,
      channel,
      opted_in: true,
      opted_in_at: new Date().toISOString(),
      source,
    });
  }

  /**
   * Revoke consent for a channel
   */
  async revokeConsent(
    userId: string,
    channel: MessageChannel
  ): Promise<void> {
    await supabase
      .from("consents")
      .update({
        opted_in: false,
        opted_out_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .eq("channel", channel);
  }

  /**
   * Bulk check consents for multiple users
   */
  async bulkCheckConsent(
    userIds: string[],
    channel: MessageChannel
  ): Promise<Map<string, boolean>> {
    const { data } = await supabase
      .from("consents")
      .select("user_id, opted_in")
      .in("user_id", userIds)
      .eq("channel", channel);

    const consentMap = new Map<string, boolean>();
    
    data?.forEach((record) => {
      consentMap.set(record.user_id, record.opted_in);
    });

    // Users not in DB are assumed to not have consented
    userIds.forEach((id) => {
      if (!consentMap.has(id)) {
        consentMap.set(id, false);
      }
    });

    return consentMap;
  }
}

export const consentService = new ConsentService();
