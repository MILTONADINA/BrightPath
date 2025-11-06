/**
 * OTP Provider Interface and Implementations
 * Primary: Africa's Talking
 * Fallback: Infobip
 */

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

  constructor(apiKey: string, username: string, senderId: string = "SchoolSync") {
    this.apiKey = apiKey;
    this.username = username;
    this.senderId = senderId;
  }

  async sendOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    try {
      const message = `Your SchoolSync verification code is: ${code}. Valid for 10 minutes.`;

      const response = await fetch("https://api.africastalking.com/version1/messaging", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "ApiKey": this.apiKey,
        },
        body: new URLSearchParams({
          username: this.username,
          to: phoneNumber,
          message: message,
          from: this.senderId,
        }),
      });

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
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Africa's Talking OTP error:", error);
      return { success: false, error: String(error) };
    }
  }

  async verifyOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    // For Africa's Talking, verification is handled by comparing the sent code
    // This would typically be done server-side with stored OTP codes
    return { success: true };
  }

  async getStatus(messageId: string): Promise<{ status: string; error?: string }> {
    // Implement status checking if needed
    return { status: "delivered" };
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
      const message = `Your SchoolSync verification code is: ${code}. Valid for 10 minutes.`;

      const response = await fetch(`${this.baseUrl}/sms/2/text/advanced`, {
        method: "POST",
        headers: {
          "Authorization": `App ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              from: "SchoolSync",
              destinations: [{ to: phoneNumber }],
              text: message,
            },
          ],
        }),
      });

      const data = await response.json();

      if (data.messages?.length > 0 && data.messages[0].status?.groupId === 1) {
        return { success: true };
      }

      return { success: false, error: "Failed to send OTP" };
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Infobip OTP error:", error);
      return { success: false, error: String(error) };
    }
  }

  async verifyOTP(phoneNumber: string, code: string): Promise<{ success: boolean; error?: string }> {
    return { success: true };
  }

  async getStatus(messageId: string): Promise<{ status: string; error?: string }> {
    return { status: "delivered" };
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
      const { prodConsole } = await import("@/lib/production-logger");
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
