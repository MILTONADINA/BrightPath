/**
 * Shared hook for payment gateway settings (M-Pesa and Stripe)
 * Centralizes loading, saving, and testing of payment gateway configurations
 */

import React, { useState, useEffect } from "react";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// Re-export types from API
export type { MPesaSettings, StripeSettings } from "@/lib/api/financial";

export function usePaymentGatewaySettings() {
  const { profile } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState<"mpesa" | "stripe" | null>(null);
  const [loadError, setLoadError] = useState<Error | null>(null);

  const [mpesaSettings, setMpesaSettings] = useState<financialApi.MPesaSettings>({
    shortcode: "",
    consumer_key: "",
    consumer_secret: "",
    passkey: "",
    is_sandbox: true,
    is_enabled: false
  });

  const [stripeSettings, setStripeSettings] = useState<financialApi.StripeSettings>({
    secret_key: "",
    publishable_key: "",
    webhook_secret: "",
    is_test_mode: true,
    is_enabled: false
  });

  const loadSettings = React.useCallback(async () => {
    if (!profile?.tenant_id) return;

    try {
      setIsLoading(true);
      setLoadError(null);

      // Load M-Pesa settings (tenant is derived from the JWT — no tenant arg).
      const mpesa = await financialApi.fetchMpesaSettings();
      if (mpesa) {
        // Secrets are write-only. Preserve the UI's legacy `shortcode` field
        // while consuming the safe GET shape's canonical business_shortcode.
        const legacyShortcode = (mpesa as financialApi.MPesaSettings).shortcode;
        setMpesaSettings({
          ...mpesa,
          shortcode: legacyShortcode ?? mpesa.business_shortcode ?? "",
        });
      }

      // Load Stripe settings (tenant is derived from the JWT — no tenant arg).
      const stripe = await financialApi.fetchStripeSettings();
      if (stripe) {
        setStripeSettings(stripe);
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error loading payment settings:", error);
      // Surface the failure so consumers can render an ErrorState instead of
      // silently showing blank fields with no feedback.
      setLoadError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setIsLoading(false);
    }
  }, [profile?.tenant_id]);

  useEffect(() => {
    loadSettings();
  }, [profile?.tenant_id, loadSettings]);

  const saveMpesaSettings = async (settings: financialApi.MPesaSettings) => {
    if (!profile?.tenant_id) {
      toast.error("No tenant found");
      return { success: false };
    }

    setIsSaving(true);
    try {
      // upsertMpesaSettings(settings) derives tenant from the JWT — passing
      // tenant_id leading sent the UUID as the body, so the settings were never saved.
      await financialApi.upsertMpesaSettings(settings);
      setMpesaSettings(settings);
      toast.success("M-Pesa settings saved successfully");
      return { success: true };
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Unknown error";
      toast.error(`Failed to save M-Pesa settings: ${errorMessage}`);
      return { success: false, error: errorMessage };
    } finally {
      setIsSaving(false);
    }
  };

  const saveStripeSettings = async (settings: financialApi.StripeSettings) => {
    if (!profile?.tenant_id) {
      toast.error("No tenant found");
      return { success: false };
    }

    setIsSaving(true);
    try {
      // upsertStripeSettings(settings) derives tenant from the JWT — passing
      // tenant_id leading sent the UUID as the body, so the settings were never saved.
      await financialApi.upsertStripeSettings(settings);
      setStripeSettings(settings);
      toast.success("Stripe settings saved successfully");
      return { success: true };
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Unknown error";
      toast.error(`Failed to save Stripe settings: ${errorMessage}`);
      return { success: false, error: errorMessage };
    } finally {
      setIsSaving(false);
    }
  };

  const testMpesaConnection = async (settings?: financialApi.MPesaSettings) => {
    const settingsToTest = settings || mpesaSettings;
    setIsTesting("mpesa");
    try {
      const result = await financialApi.testMpesaConnection(settingsToTest);
      if (result.success) {
        toast.success(result.message || "M-Pesa connection successful!");
        return { success: true };
      } else {
        const message = result.message || (result as { error?: string }).error || "Unknown error";
        toast.error("M-Pesa connection failed: " + message);
        return { success: false, error: message };
      }
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Unknown error";
      toast.error(`Test failed: ${errorMessage}`);
      return { success: false, error: errorMessage };
    } finally {
      setIsTesting(null);
    }
  };

  const testStripeConnection = async (settings?: financialApi.StripeSettings) => {
    const settingsToTest = settings || stripeSettings;
    setIsTesting("stripe");
    try {
      const result = await financialApi.testStripeConnection(settingsToTest);
      if (result.success) {
        toast.success(result.message || "Stripe connection successful!");
        return { success: true };
      } else {
        const message = result.message || (result as { error?: string }).error || "Unknown error";
        toast.error("Stripe connection failed: " + message);
        return { success: false, error: message };
      }
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Unknown error";
      toast.error(`Test failed: ${errorMessage}`);
      return { success: false, error: errorMessage };
    } finally {
      setIsTesting(null);
    }
  };

  const mpesaConfigured = mpesaSettings.is_configured === true || Boolean(
    mpesaSettings.shortcode && mpesaSettings.consumer_key && mpesaSettings.consumer_secret && mpesaSettings.passkey,
  );
  const stripeConfigured = stripeSettings.is_configured === true || Boolean(
    stripeSettings.secret_key && stripeSettings.publishable_key,
  );

  return {
    // State
    mpesaSettings,
    stripeSettings,
    isLoading,
    isSaving,
    isTesting,
    loadError,
    mpesaConfigured,
    stripeConfigured,

    // Actions
    setMpesaSettings,
    setStripeSettings,
    saveMpesaSettings,
    saveStripeSettings,
    testMpesaConnection,
    testStripeConnection,
    reloadSettings: loadSettings,
  };
}
