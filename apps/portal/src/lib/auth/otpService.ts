/**
 * OTP Service
 *
 * SECURITY (audit F-036): SMS provider secrets (Africa's Talking / Infobip API
 * keys) must NEVER live in the client bundle — any VITE_-prefixed value is
 * compiled into the public JS and is trivially extractable + abusable. The
 * client therefore performs NO direct provider dispatch and holds NO provider
 * credentials. It asks the backend to send the OTP; the backend generates the
 * code, stores the verification record, and relays the SMS through the
 * provider it owns (backend/src/communication/sms).
 */

import { } from "@/integrations/supabase/client"; // auth only
import { backendApi } from "@/lib/api/backendApi";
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
  /**
   * Send OTP to phone number.
   *
   * The backend generates the code, stores the verification record, and
   * dispatches the SMS via its own provider credentials. The client only
   * supplies the destination phone number.
   */
  async sendOTP(phone: string): Promise<{ success: boolean; verificationId?: string; error?: string }> {
    const cleanPhone = phone.replace(/\D/g, "");

    try {
      const { data } = await backendApi.post<{ id?: string; error?: string }>("/auth/otp/send", {
        phone: cleanPhone,
      });

      if (!data?.id) {
        return {
          success: false,
          error: data?.error || "Failed to send OTP. Please try again later.",
        };
      }

      return {
        success: true,
        verificationId: data.id,
      };
    } catch (error) {
      prodConsole.error("Error sending OTP:", error);
      return {
        success: false,
        error: "Failed to send OTP. Please try again later.",
      };
    }
  }

  /**
   * Verify OTP code
   */
  async verifyOTP(verificationId: string, code: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Verify OTP via backend API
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
  async isPhoneVerified(_userId?: string): Promise<boolean> {
    try {
      // Self-scoped: the backend derives the user from the JWT (audit F-072).
      const { data } = await backendApi.get<{ phone_verified: boolean }>(`/auth/otp/phone-verified`);
      return data?.phone_verified === true;
    } catch {
      return false;
    }
  }

  /**
   * Mark the caller's own phone as verified. The backend derives the user from
   * the JWT (audit F-002); phone is the only meaningful field.
   */
  async markPhoneVerified(_userId: string, phone: string): Promise<void> {
    await backendApi.post("/auth/otp/mark-phone-verified", { phone });
  }
}

export const otpService = new OTPService();
