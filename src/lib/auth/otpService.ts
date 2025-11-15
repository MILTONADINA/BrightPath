/**
 * OTP Service
 * Handles phone verification flow with provider fallback
 */

import { supabase } from "@/integrations/supabase/client.ts";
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
          // SECURITY: Use crypto.randomUUID for verification ID generation
          const verificationId = crypto.randomUUID();
          // Store verification in DB
          const { data, error } = await supabase
            .from("otp_verifications")
            .insert({
              phone: cleanPhone,
              verification_id: verificationId,
              provider: provider.constructor.name,
              code, // Store for verification
              expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
            })
            .select()
            .maybeSingle();

          if (error) throw error;
          if (!data) {
            throw new Error("Failed to create OTP verification record");
          }

          return {
            success: true,
            verificationId: data.id,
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
      // Get verification record
      const { data: verification, error: fetchError } = await supabase
        .from("otp_verifications")
        .select("id, verification_id, phone, code, provider, verified, verified_at, attempts, expires_at, created_at")
        .eq("id", verificationId)
        .maybeSingle();

      if (fetchError || !verification) {
        return { success: false, error: "Verification not found" };
      }

      // Check if expired
      if (new Date(verification.expires_at) < new Date()) {
        return { success: false, error: "OTP expired. Please request a new code." };
      }

      // Check if already verified
      if (verification.verified) {
        return { success: false, error: "This code has already been used" };
      }

      // Check attempts
      if (verification.attempts >= 5) { // Increased attempts for better UX
        return { success: false, error: "Too many attempts. Please request a new code." };
      }

      // Verify code
      const isValid = verification.code === code;

      if (!isValid) {
        // Increment attempts
        await supabase
          .from("otp_verifications")
          .update({ attempts: verification.attempts + 1 })
          .eq("id", verificationId);

        return { success: false, error: "Invalid code. Please try again." };
      }

      // Mark as verified
      await supabase
        .from("otp_verifications")
        .update({ verified: true, verified_at: new Date().toISOString() })
        .eq("id", verificationId);

      return { success: true };
    } catch (error) {
      prodConsole.error("Error verifying OTP:", error);
      return { success: false, error: "Verification failed. Please try again." };
    }
  }

  /**
   * Check if phone is verified for user
   */
  async isPhoneVerified(userId: string): Promise<boolean> {
    const { data } = await supabase
      .from("profiles")
      .select("phone_verified")
      .eq("id", userId)
      .maybeSingle();

    return data?.phone_verified === true;
  }

  /**
   * Mark phone as verified for user
   */
  async markPhoneVerified(userId: string, phone: string): Promise<void> {
    await supabase
      .from("profiles")
      .update({
        phone,
        phone_verified: true,
        phone_verified_at: new Date().toISOString(),
      })
      .eq("id", userId);
  }
}

export const otpService = new OTPService();
