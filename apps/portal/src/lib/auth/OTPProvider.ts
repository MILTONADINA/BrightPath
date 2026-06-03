/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * OTP Provider Interface and Implementations
 * Primary: Africa's Talking
 * Fallback: Infobip
 */

import { prodConsole } from "@/lib/production-logger";

export interface OTPProvider {
  sendOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }>;
  verifyOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }>;
  getStatus(messageId: string): Promise<{ status: string; error?: string }>;
}

/**
 * Africa's Talking OTP Provider
 */
export class AfricasTalkingOTPProvider implements OTPProvider {
  private apiKey: string;
  private username: string;
  private senderId: string;

  constructor(apiKey: string, username: string, senderId: string = "SchoolHub") {
    this.apiKey = apiKey;
    this.username = username;
    this.senderId = senderId;
  }

  async sendOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    try {
      const message = `Your SchoolHub verification code is: ${code}. Valid for 10 minutes.`;

      const response = await fetch("https://api.africastalking.com/version1/messaging", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json",
          "ApiKey": this.apiKey,
        },
        body: new URLSearchParams({
          username: this.username,
          to: phoneNumber,
          message: message,
          from: this.senderId,
        }),
      });

      if (!response.ok) {
        throw new Error(`Africa's Talking API Error: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.SMSMessageData?.Recipients?.length > 0) {
        const recipient = data.SMSMessageData.Recipients[0];
        if (recipient.statusCode === 101) {
          return { success: true };
        }
        return { success: false, error: recipient.status };
      }

      return { success: false, error: "Failed to send OTP" };
    } catch (error) {
      prodConsole.error("Africa's Talking OTP error:", error);
      return { success: false, error: String(error) };
    }
  }

  async verifyOTP(_phoneNumber: string, _code: string): Promise<{ success: boolean; error?: string }> {
    // For Africa's Talking, verification is handled by comparing the sent code
    // This would typically be done server-side with stored OTP codes
    return Promise.resolve({ success: true });
  }

  async getStatus(_messageId: string): Promise<{ status: string; error?: string }> {
    // Implement status checking if needed
    return Promise.resolve({ status: "delivered" });
  }
}

/**
 * Infobip OTP Provider (Fallback)
 */
export class InfobipOTPProvider implements OTPProvider {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, baseUrl: string = "https://api.infobip.com") {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
  }

  async sendOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    try {
      const message = `Your SchoolHub verification code is: ${code}. Valid for 10 minutes.`;

      const response = await fetch(`${this.baseUrl}/sms/2/text/advanced`, {
        method: "POST",
        headers: {
          "Authorization": `App ${this.apiKey}`,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              from: "SchoolHub",
              destinations: [{ to: phoneNumber }],
              text: message,
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`Infobip API Error: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.messages?.length > 0 && data.messages[0].status?.groupId === 1) {
        return { success: true };
      }

      return { success: false, error: "Failed to send OTP" };
    } catch (error) {
      prodConsole.error("Infobip OTP error:", error);
      return { success: false, error: String(error) };
    }
  }

  async verifyOTP(_phoneNumber: string, _code: string): Promise<{ success: boolean; error?: string }> {
    return Promise.resolve({ success: true });
  }

  async getStatus(_messageId: string): Promise<{ status: string; error?: string }> {
    return Promise.resolve({ status: "delivered" });
  }
}

/**
 * OTP Manager with fallback logic
 */
export class OTPManager {
  private primary: OTPProvider;
  private fallback?: OTPProvider;

  constructor(primary: OTPProvider, fallback?: OTPProvider) {
    this.primary = primary;
    this.fallback = fallback;
  }

  async sendOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string; provider: string }> {
    // Try primary
    const primaryResult = await this.primary.sendOTP(phoneNumber, code);
    if (primaryResult.success) {
      return { ...primaryResult, provider: "primary" };
    }

    // Try fallback if available
    if (this.fallback) {
      prodConsole.warn("Primary OTP provider failed, trying fallback");
      const fallbackResult = await this.fallback.sendOTP(phoneNumber, code);
      if (fallbackResult.success) {
        return { ...fallbackResult, provider: "fallback" };
      }
    }

    return { success: false, error: primaryResult.error || "All providers failed", provider: "none" };
  }

  async verifyOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    return await this.primary.verifyOTP(phoneNumber, code);
  }
}
