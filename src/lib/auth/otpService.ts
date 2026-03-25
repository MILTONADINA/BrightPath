/**
 * OTP Service
 * Handles phone verification flow with provider fallback
 */

import { supabase } from "@/integrations/supabase/client"; // auth only
import { backendApi } from "@/lib/api/backendApi";
import { OTPProvider, AfricasTalkingOTPProvider, InfobipOTPProvider } from "./OTPProvider";
import { getConfig } from "@/lib/config";
import { prodConsole } from "@/lib/production-logger";

export interface OTPVerification {
  id: string;
  phone: string;
  code: string;
  expiresAt: Date;
  attempts: number;
  verified: boolean;
}

export class OTPService {
  private providers: OTPProvider[] = [];

  constructor() {
    const config = getConfig();
    if (config.communication.sms.enabled) {
      if (config.communication.sms.provider === 'africas_talking') {
        this.providers.push(new AfricasTalkingOTPProvider(
          import.meta.env.VITE_AFRICASTALKING_API_KEY || "",
          import.meta.env.VITE_AFRICASTALKING_USERNAME || ""
        ));
      } else {
        this.providers.push(new InfobipOTPProvider(
          import.meta.env.VITE_INFOBIP_API_KEY || ""
        ));
      }
    }
  }

  private generateCode(): string {
    // SECURITY: Generate a 6-digit code using cryptographically secure randomness
    // Use crypto.getRandomValues instead of Math.random() for OTP generation
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    // Generate number between 100000-999999 (6 digits)
    const code = (array[0] % 900000) + 100000;
    return code.toString();
  }

  /**
   * Send OTP to phone number
   * Tries primary provider, falls back to secondary
   */
  async sendOTP(phone: string): Promise<{ success: boolean; verificationId?: string; error?: string }> {
    // Clean phone number
    const cleanPhone = phone.replace(/\D/g, "");
    const code = this.generateCode();

    // Try each provider in order
    for (const provider of this.providers) {
      try {
        const result = await provider.sendOTP(cleanPhone, code);
        if (result.success) {
          // Store verification via backend API
          // TODO: Create backend endpoint POST /auth/otp/send
          const { data: otpData } = await backendApi.post<{ id: string }>("/auth/otp/send", {
            phone: cleanPhone,
            provider: provider.constructor.name,
            code,
          });

          if (!otpData?.id) {
            throw new Error("Failed to create OTP verification record");
          }

          return {
            success: true,
            verificationId: otpData.id,
          };
        }
      } catch (error) {
        prodConsole.error(`Provider ${provider.constructor.name} failed:`, error);
        // Continue to next provider
      }
    }

    return {
      success: false,
      error: "Failed to send OTP. Please try again later.",
    };
  }

  /**
   * Verify OTP code
   */
  async verifyOTP(verificationId: string, code: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Verify OTP via backend API
      // TODO: Create backend endpoint POST /auth/otp/verify
      const { data } = await backendApi.post<{ success: boolean; error?: string }>("/auth/otp/verify", {
        verificationId,
        code,
      });

      return { success: data?.success ?? false, error: data?.error };
    } catch (error) {
      prodConsole.error("Error verifying OTP:", error);
      return { success: false, error: "Verification failed. Please try again." };
    }
  }

  /**
   * Check if phone is verified for user
   */
  async isPhoneVerified(userId: string): Promise<boolean> {
    try {
      // TODO: Create backend endpoint GET /auth/otp/phone-verified/:userId
      const { data } = await backendApi.get<{ phone_verified: boolean }>(`/auth/otp/phone-verified/${userId}`);
      return data?.phone_verified === true;
    } catch {
      return false;
    }
  }

  /**
   * Mark phone as verified for user
   */
  async markPhoneVerified(userId: string, phone: string): Promise<void> {
    // TODO: Create backend endpoint POST /auth/otp/mark-phone-verified
    await backendApi.post("/auth/otp/mark-phone-verified", {
      userId,
      phone,
    });
  }
}

export const otpService = new OTPService();
