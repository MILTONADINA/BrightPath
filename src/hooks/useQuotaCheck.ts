/**
 * Quota Enforcement Hook
 * Checks and enforces plan limits before operations
 */

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { checkQuotaAvailable, incrementUsage, QuotaStatus } from "@/lib/entitlements/quotaService";
import { toast } from "sonner";

export function useQuotaCheck() {
  const { profile } = useAuth();
  const [isChecking, setIsChecking] = useState(false);

  /**
   * Check if quota is available for an operation
   * Shows upgrade prompt if quota exceeded
   */
  const checkQuota = async (
    counterKey: string,
    increment: number = 1,
    options?: {
      showToast?: boolean;
      customMessage?: string;
    }
  ): Promise<QuotaStatus> => {
    if (!profile?.tenant_id) {
      throw new Error("User not authenticated");
    }

    setIsChecking(true);
    try {
      const status = await checkQuotaAvailable(
        profile.tenant_id,
        counterKey,
        increment
      );

      if (!status.allowed && options?.showToast !== false) {
        const message = options?.customMessage || 
          `You've reached your ${counterKey.replace(/_/g, ' ')} limit. Upgrade your plan to continue.`;
        toast.error(message, {
          action: {
            label: "Upgrade Plan",
            onClick: () => {
              window.location.href = "/settings/subscription";
            }
          }
        });
      }

      return status;
    } finally {
      setIsChecking(false);
    }
  };

  /**
   * Check quota and increment if allowed
   * Returns whether the operation was allowed
   */
  const checkAndIncrement = async (
    counterKey: string,
    increment: number = 1,
    options?: {
      showToast?: boolean;
      customMessage?: string;
    }
  ): Promise<boolean> => {
    const status = await checkQuota(counterKey, increment, options);
    
    if (status.allowed && !status.unlimited && profile?.tenant_id) {
      await incrementUsage(profile.tenant_id, counterKey, increment);
    }

    return status.allowed;
  };

  return {
    checkQuota,
    checkAndIncrement,
    isChecking
  };
}

// Predefined counter keys for common operations
export const QUOTA_KEYS = {
  MAX_STUDENTS: "max_students",
  MAX_STAFF: "max_staff",
  MAX_CLASSES: "max_classes",
  SMS_MESSAGES: "sms_messages",
  STORAGE_GB: "storage_gb",
  API_CALLS: "api_calls",
  EMAIL_SENDS: "email_sends",
  WHATSAPP_MESSAGES: "whatsapp_messages",
  BULK_IMPORTS: "bulk_imports",
  REPORTS_GENERATED: "reports_generated",
} as const;
