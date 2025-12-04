/**
 * Hook for showing contextual prompts when trying to use features that aren't configured
 * Matches specification: "Contextual prompts when trying to use features not configured"
 */

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface FeatureConfig {
  feature: string;
  configured: boolean;
  setupRoute: string;
  featureName: string;
  description: string;
}

export function useFeatureConfigurationPrompt() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  // Check M-Pesa configuration
  const { data: mpesaConfig } = useQuery({
    queryKey: ["mpesa-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };

      try {
        const { data, error } = await supabase
          .from("mpesa_settings")
          .select("is_enabled")
          .eq("tenant_id", profile.tenant_id)
          .eq("is_enabled", true)
          .maybeSingle();

        // If table doesn't exist, return not configured
        if (error && (error.code === "PGRST116" || error.code === "42P01")) {
          return { configured: false };
        }
        if (error) throw error;

        return { configured: !!data };
      } catch (error) {
        // Table doesn't exist or other error, return not configured
        return { configured: false };
      }
    },
    enabled: !!profile?.tenant_id,
  });

  // Check SMS configuration
  const { data: smsConfig } = useQuery({
    queryKey: ["sms-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };

      try {
        const { data, error } = await supabase
          .from("sms_settings")
          .select("is_enabled")
          .eq("tenant_id", profile.tenant_id)
          .eq("is_enabled", true)
          .maybeSingle();

        // If table doesn't exist, return not configured
        if (error && (error.code === "PGRST116" || error.code === "42P01")) {
          return { configured: false };
        }
        if (error) throw error;

        return { configured: !!data };
      } catch (error) {
        // Table doesn't exist or other error, return not configured
        return { configured: false };
      }
    },
    enabled: !!profile?.tenant_id,
  });

  // Check WhatsApp configuration
  const { data: whatsappConfig } = useQuery({
    queryKey: ["whatsapp-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };

      try {
        const { data, error } = await supabase
          .from("whatsapp_settings")
          .select("is_enabled")
          .eq("tenant_id", profile.tenant_id)
          .eq("is_enabled", true)
          .maybeSingle();

        // If table doesn't exist, return not configured
        if (error && (error.code === "PGRST116" || error.code === "42P01")) {
          return { configured: false };
        }
        if (error) throw error;

        return { configured: !!data };
      } catch (error) {
        // Table doesn't exist or other error, return not configured
        return { configured: false };
      }
    },
    enabled: !!profile?.tenant_id,
  });

  // Check Airtel Money configuration
  const { data: airtelConfig } = useQuery({
    queryKey: ["airtel-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };

      try {
        const { data, error } = await supabase
          .from("integration_settings")
          .select("is_enabled")
          .eq("tenant_id", profile.tenant_id)
          .eq("is_enabled", true)
          .maybeSingle();

        // If table doesn't exist, return not configured
        if (error && (error.code === "PGRST116" || error.code === "42P01")) {
          return { configured: false, fallback: true };
        }
        if (error) throw error;

        return { configured: !!data };
      } catch {
        // Table doesn't exist yet, fallback to M-Pesa check
        return { configured: false, fallback: true };
      }
    },
    enabled: !!profile?.tenant_id,
  });

  // Check MTN Mobile Money configuration
  const { data: mtnConfig } = useQuery({
    queryKey: ["mtn-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };

      try {
        const { data, error } = await supabase
          .from("mtn_settings")
          .select("is_enabled")
          .eq("tenant_id", profile.tenant_id)
          .eq("is_enabled", true)
          .maybeSingle();

        // If table doesn't exist, return not configured
        if (error && (error.code === "PGRST116" || error.code === "42P01")) {
          return { configured: false, fallback: true };
        }
        if (error) throw error;

        return { configured: !!data };
      } catch {
        // Table doesn't exist yet, fallback to M-Pesa check
        return { configured: false, fallback: true };
      }
    },
    enabled: !!profile?.tenant_id,
  });

  const checkAndPrompt = useCallback(
    async (feature: "mpesa" | "sms" | "whatsapp" | "airtel" | "mtn"): Promise<boolean> => {
      let config: FeatureConfig | null = null;

      switch (feature) {
        case "mpesa":
          if (!mpesaConfig?.configured) {
            config = {
              feature: "mpesa",
              configured: false,
              setupRoute: "/settings/integrations",
              featureName: "M-Pesa Payment Integration",
              description: "M-Pesa is not configured. You need to set up your M-Pesa credentials to accept mobile money payments.",
            };
          }
          break;
        case "airtel": {
          // Check dedicated Airtel settings, fallback to M-Pesa if table doesn't exist
          const airtelConfigured = airtelConfig?.configured || (airtelConfig?.fallback && mpesaConfig?.configured);
          if (!airtelConfigured) {
            config = {
              feature: "airtel",
              configured: false,
              setupRoute: "/settings/integrations",
              featureName: "Airtel Money Payment Integration",
              description: "Airtel Money is not configured. You need to set up your Airtel Money credentials to accept mobile money payments.",
            };
          }
          break;
        }
        case "mtn": {
          // Check dedicated MTN settings, fallback to M-Pesa if table doesn't exist
          const mtnConfigured = mtnConfig?.configured || (mtnConfig?.fallback && mpesaConfig?.configured);
          if (!mtnConfigured) {
            config = {
              feature: "mtn",
              configured: false,
              setupRoute: "/settings/integrations",
              featureName: "MTN Mobile Money Payment Integration",
              description: "MTN Mobile Money is not configured. You need to set up your MTN Mobile Money credentials to accept mobile money payments.",
            };
          }
          break;
        }
        case "sms":
          if (!smsConfig?.configured) {
            config = {
              feature: "sms",
              configured: false,
              setupRoute: "/settings/integrations",
              featureName: "SMS Integration",
              description: "SMS service is not configured. You need to set up your SMS provider to send text messages.",
            };
          }
          break;
        case "whatsapp":
          if (!whatsappConfig?.configured) {
            config = {
              feature: "whatsapp",
              configured: false,
              setupRoute: "/settings/integrations",
              featureName: "WhatsApp Integration",
              description: "WhatsApp Business API is not configured. You need to set up your WhatsApp credentials to send messages.",
            };
          }
          break;
      }

      if (config && !config.configured) {
        return new Promise((resolve) => {
          const handleSetup = () => {
            navigate(config!.setupRoute);
            resolve(false);
          };

          // Show toast with action button
          toast.error(config.description, {
            action: {
              label: "Set Up Now",
              onClick: handleSetup,
            },
            duration: 10000,
          });

          resolve(false);
        });
      }

      return true;
    },
    [mpesaConfig, smsConfig, whatsappConfig, airtelConfig, mtnConfig, navigate]
  );

  return {
    checkAndPrompt,
    mpesaConfigured: mpesaConfig?.configured ?? false,
    smsConfigured: smsConfig?.configured ?? false,
    whatsappConfigured: whatsappConfig?.configured ?? false,
  };
}

