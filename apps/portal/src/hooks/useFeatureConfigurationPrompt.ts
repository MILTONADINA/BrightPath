/**
 * Hook for showing contextual prompts when trying to use features that aren't configured
 * Matches specification: "Contextual prompts when trying to use features not configured"
 */

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import * as communicationApi from "@/lib/api/communication";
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
  const { data: mpesaConfig, error: mpesaError } = useQuery({
    queryKey: ["mpesa-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };
      const configured = await communicationApi.checkMpesaConfigured(profile.tenant_id);
      return { configured };
    },
    enabled: !!profile?.tenant_id,
  });

  // Check SMS configuration
  const { data: smsConfig, error: smsError } = useQuery({
    queryKey: ["sms-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };
      const configured = await communicationApi.checkSmsConfigured(profile.tenant_id);
      return { configured };
    },
    enabled: !!profile?.tenant_id,
  });

  // Check WhatsApp configuration
  const { data: whatsappConfig, error: whatsappError } = useQuery({
    queryKey: ["whatsapp-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };
      const configured = await communicationApi.checkWhatsappConfigured(profile.tenant_id);
      return { configured };
    },
    enabled: !!profile?.tenant_id,
  });

  // Check Airtel Money configuration
  const { data: airtelConfig, error: airtelError } = useQuery({
    queryKey: ["airtel-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };
      const configured = await communicationApi.checkAirtelConfigured(profile.tenant_id);
      return { configured };
    },
    enabled: !!profile?.tenant_id,
  });

  // Check MTN Mobile Money configuration
  const { data: mtnConfig, error: mtnError } = useQuery({
    queryKey: ["mtn-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { configured: false };
      const configured = await communicationApi.checkMtnConfigured(profile.tenant_id);
      return { configured };
    },
    enabled: !!profile?.tenant_id,
  });

  const checkAndPrompt = useCallback(
    async (feature: "mpesa" | "sms" | "whatsapp" | "airtel" | "mtn"): Promise<boolean> => {
      const status = {
        mpesa: { data: mpesaConfig, error: mpesaError },
        sms: { data: smsConfig, error: smsError },
        whatsapp: { data: whatsappConfig, error: whatsappError },
        airtel: { data: airtelConfig, error: airtelError },
        mtn: { data: mtnConfig, error: mtnError },
      }[feature];
      if (!status.data || status.error) {
        toast.error(
          `${feature.toUpperCase()} configuration status is unavailable. Retry before continuing.`,
        );
        return false;
      }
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
          if (!airtelConfig.configured) {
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
          if (!mtnConfig.configured) {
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
            void navigate(config!.setupRoute); // void: navigate does not reject
            resolve(false);
          };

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
    [
      mpesaConfig,
      mpesaError,
      smsConfig,
      smsError,
      whatsappConfig,
      whatsappError,
      airtelConfig,
      airtelError,
      mtnConfig,
      mtnError,
      navigate,
    ]
  );

  return {
    checkAndPrompt,
    mpesaConfigured: mpesaConfig?.configured ?? false,
    smsConfigured: smsConfig?.configured ?? false,
    whatsappConfigured: whatsappConfig?.configured ?? false,
  };
}
