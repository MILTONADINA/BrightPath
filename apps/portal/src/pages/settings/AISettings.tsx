/**
 * AI Settings Page
 * Tenant-level AI feature configuration
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SecurityIcon from "@mui/icons-material/Security";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchAISettingsDetailed, updateAISettingsDetailed } from "@/lib/api/settings";
import { useTenantPlan } from "@/hooks/usePlanGating";
import type { PlanCode } from "@/lib/features/planMatrix";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { getFeaturesByCategory } from "@/lib/features/featureRegistry";
import { getUsageSummary } from "@/lib/features/usageTracking";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

import { AISettingsUsageSection } from "./AISettingsUsageSection";
import { AISettingsFeatureToggles } from "./AISettingsFeatureToggles";
import { AISettingsLanguageCard } from "./AISettingsLanguageCard";

export default function AISettings() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const { data: tenantPlan } = useTenantPlan();

  // Fetch AI settings
  const {
    data: settings,
    isLoading,
    error: settingsError,
    refetch: refetchSettings,
  } = useQuery({
    queryKey: ["ai-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const data = await fetchAISettingsDetailed();

      if (!data) {
        // No ai_settings row yet for this tenant. The backend exposes only
        // GET + PATCH on /settings/ai/detailed; PATCH auto-creates the row via
        // prisma.upsert and derives tenant_id from the JWT (no client tenant_id).
        await updateAISettingsDetailed({
          summaries_enabled: true,
          templates_enabled: true,
          heuristics_enabled: true,
          ocr_enabled: true,
          speech_enabled: true,
          study_aids_enabled: true,
          student_privacy_mode: true,
          default_tts_language: "en-US",
          default_stt_language: "en-US",
        });
        return await fetchAISettingsDetailed();
      }

      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch usage summary
  const { data: usageSummary } = useQuery({
    queryKey: ["usage-summary", profile?.tenant_id, tenantPlan?.plan_tier],
    queryFn: async () => {
      if (!profile?.tenant_id || !tenantPlan?.plan_tier) return [];
      const planCode = tenantPlan.plan_tier as PlanCode;
      return await getUsageSummary(profile.tenant_id, planCode);
    },
    enabled: !!profile?.tenant_id && !!tenantPlan?.plan_tier,
  });

  // Update settings mutation
  const updateSettings = useMutation({
    mutationFn: async (updates: Parameters<typeof updateAISettingsDetailed>[0]) => {
      if (!profile?.tenant_id) {
        toast({
          title: "Configuration Error",
          description: "Unable to save settings: School information not found.",
          variant: "destructive",
        });
        return;
      }

      await updateAISettingsDetailed(updates);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["ai-settings"] });
      toast({
        title: "Settings Updated",
        description: "AI settings have been saved successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleToggle = async (key: string, value: boolean) => {
    setIsSaving(true);
    try {
      await updateSettings.mutateAsync({ [key]: value });
    } catch {
      // updateSettings.onError already toasts the failure.
    } finally {
      setIsSaving(false);
    }
  };

  const handleLanguageChange = async (key: string, value: string) => {
    setIsSaving(true);
    try {
      await updateSettings.mutateAsync({ [key]: value });
    } catch {
      // updateSettings.onError already toasts the failure.
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (settingsError) {
    return (
      <ErrorState
        error={settingsError}
        title="AI settings unavailable"
        message="Your saved configuration could not be loaded. Retry before making changes."
        retry={() => void refetchSettings()}
      />
    );
  }

  const aiFeatures = [
    ...getFeaturesByCategory("ai_summaries"),
    ...getFeaturesByCategory("ai_templates"),
    ...getFeaturesByCategory("ai_heuristics"),
    ...getFeaturesByCategory("ai_ocr"),
    ...getFeaturesByCategory("ai_speech"),
    ...getFeaturesByCategory("ai_study"),
    ...getFeaturesByCategory("ai_analytics"),
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>AI Features</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure AI features and privacy settings for your institution
        </Box>
      </div>

      {/* Privacy Warning */}
      <Alert>
        <SecurityIcon sx={{ height: 16, width: 16 }} />
        <AlertTitle>Local Processing Only</AlertTitle>
        <AlertDescription>
          All AI features run locally on your devices or on our secure edge network.
          No data is sent to external AI services. Your data stays private.
        </AlertDescription>
      </Alert>

      <AISettingsUsageSection usageSummary={usageSummary || []} />

      <AISettingsFeatureToggles
        settings={settings as Record<string, unknown> | null}
        onToggle={(key, value) => { void handleToggle(key, value); }}
        isSaving={isSaving}
      />

      <AISettingsLanguageCard
        settings={settings as Record<string, unknown> | null}
        onLanguageChange={(key, value) => { void handleLanguageChange(key, value); }}
        aiFeatures={aiFeatures}
      />
    </Box>
  );
}
