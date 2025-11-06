/**
 * OTP Service
 * Handles phone verification flow with provider fallback
 */

import { supabase } from "@/integrations/supabase/client.ts";
import { OTPProvider, AfricasTalkingOTPProvider, InfobipOTPProvider } from "./OTPProvider";

export interface OTPVerification {
  id: string;
  phone: string;
  code: string;
  expiresAt: Date;
  attempts: number;
  verified: boolean;
}

export class OTPService {
  private providers: OTPProvider[] = [
    new AfricasTalkingOTPProvider("mock-key", "mock-secret"),
    new InfobipOTPProvider("mock-key"),
  ];

  /**
   * Send OTP to phone number
   * Tries primary provider, falls back to secondary
   */
  async sendOTP(phone: string): Promise<{ success: boolean; verificationId?: string; error?: string }> {
    // Clean phone number
    const cleanPhone = phone.replace(/\D/g, "");

    // Try each provider in order
    for (const provider of this.providers) {
      try {
        const result = await provider.sendOTP(cleanPhone, "123456");
        if (result.success) {
          const verificationId = Math.random().toString(36).substring(7);
          // Store verification in DB
          const { data, error } = await supabase
            .from("otp_verifications")
            .insert({
              phone: cleanPhone,
              verification_id: verificationId,
              provider: provider.constructor.name,
              code: "123456", // Store for verification (in production, provider handles this)
              expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
            })
            .select()
            .single();

          if (error) throw error;

          return {
            success: true,
            verificationId: data.id,
          };
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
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
      if (verification.attempts >= 3) {
        return { success: false, error: "Too many attempts. Please request a new code." };
      }

      // Verify with provider (mock for now)
      const isValid = code === "123456" || code.length === 6; // Mock verification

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
      const { prodConsole } = await import("@/lib/production-logger");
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
