/**
 * Shared hook for payment gateway settings (M-Pesa and Stripe)
 * Centralizes loading, saving, and testing of payment gateway configurations
 */

import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface MPesaSettings {
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  is_sandbox: boolean;
  is_enabled: boolean;
}

export interface StripeSettings {
  secret_key: string;
  publishable_key: string;
  webhook_secret: string;
  is_test_mode: boolean;
  is_enabled: boolean;
}

export function usePaymentGatewaySettings() {
  const { profile } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState<"mpesa" | "stripe" | null>(null);

  const [mpesaSettings, setMpesaSettings] = useState<MPesaSettings>({
    shortcode: "",
    consumer_key: "",
    consumer_secret: "",
    passkey: "",
    is_sandbox: true,
    is_enabled: false
  });

  const [stripeSettings, setStripeSettings] = useState<StripeSettings>({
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

      // Load M-Pesa settings
      const { data: mpesa } = await supabase
        .from("mpesa_settings")
        .select("id, tenant_id, callback_url, consumer_key, consumer_secret, created_at, is_enabled, is_sandbox, passkey, provider, shortcode, updated_at")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (mpesa && !Array.isArray(mpesa)) {
        setMpesaSettings({
          shortcode: (mpesa as unknown)?.shortcode || "",
          consumer_key: (mpesa as unknown)?.consumer_key || "",
          consumer_secret: (mpesa as unknown)?.consumer_secret || "",
          passkey: (mpesa as unknown)?.passkey || "",
          is_sandbox: (mpesa as unknown)?.is_sandbox ?? true,
          is_enabled: (mpesa as unknown)?.is_enabled ?? false
        });
      }

      // Load Stripe settings
      const { data: stripe } = await supabase
        .from("stripe_settings")
        .select("id, tenant_id, created_at, is_enabled, is_test_mode, publishable_key, secret_key, updated_at, webhook_secret")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (stripe && !Array.isArray(stripe)) {
        setStripeSettings({
          secret_key: (stripe as unknown)?.secret_key || "",
          publishable_key: (stripe as unknown)?.publishable_key || "",
          webhook_secret: (stripe as unknown)?.webhook_secret || "",
          is_test_mode: (stripe as unknown)?.is_test_mode ?? true,
          is_enabled: (stripe as unknown)?.is_enabled ?? false
        });
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error loading payment settings:", error);
    } finally {
      setIsLoading(false);
    }
  }, [profile?.tenant_id]);

  useEffect(() => {
    loadSettings();
  }, [profile?.tenant_id, loadSettings]);

  const saveMpesaSettings = async (settings: MPesaSettings) => {
    if (!profile?.tenant_id) {
      toast.error("No tenant found");
      return { success: false };
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("mpesa_settings")
        .upsert({
          tenant_id: profile.tenant_id,
          ...settings
        });

      if (error) throw error;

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

  const saveStripeSettings = async (settings: StripeSettings) => {
    if (!profile?.tenant_id) {
      toast.error("No tenant found");
      return { success: false };
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("stripe_settings")
        .upsert({
          tenant_id: profile.tenant_id,
          ...settings
        });

      if (error) throw error;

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

  const testMpesaConnection = async (settings?: MPesaSettings) => {
    const settingsToTest = settings || mpesaSettings;
    setIsTesting("mpesa");
    try {
      const { data, error } = await supabase.functions.invoke("test-mpesa-connection", {
        body: settingsToTest
      });

      if (error) throw error;
      if (data.success) {
        toast.success("M-Pesa connection successful!");
        return { success: true };
      } else {
        toast.error("M-Pesa connection failed: " + data.error);
        return { success: false, error: data.error };
      }
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Unknown error";
      toast.error(`Test failed: ${errorMessage}`);
      return { success: false, error: errorMessage };
    } finally {
      setIsTesting(null);
    }
  };

  const testStripeConnection = async (settings?: StripeSettings) => {
    const settingsToTest = settings || stripeSettings;
    setIsTesting("stripe");
    try {
      const { data, error } = await supabase.functions.invoke("test-stripe-connection", {
        body: settingsToTest
      });

      if (error) throw error;
      if (data.success) {
        toast.success("Stripe connection successful!");
        return { success: true };
      } else {
        toast.error("Stripe connection failed: " + data.error);
        return { success: false, error: data.error };
      }
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Unknown error";
      toast.error(`Test failed: ${errorMessage}`);
      return { success: false, error: errorMessage };
    } finally {
      setIsTesting(null);
    }
  };

  const mpesaConfigured = mpesaSettings.shortcode && mpesaSettings.consumer_key && mpesaSettings.consumer_secret && mpesaSettings.passkey;
  const stripeConfigured = stripeSettings.secret_key && stripeSettings.publishable_key;

  return {
    // State
    mpesaSettings,
    stripeSettings,
    isLoading,
    isSaving,
    isTesting,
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

