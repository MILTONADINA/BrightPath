/**
 * AI Settings Page
 * Tenant-level AI feature configuration
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SecurityIcon from "@mui/icons-material/Security";
import TranslateIcon from "@mui/icons-material/Translate";
import WarningIcon from "@mui/icons-material/Warning";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenantPlan } from "@/hooks/usePlanGating";
import type { PlanCode } from "@/lib/features/planMatrix";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getFeaturesByCategory } from "@/lib/features/featureRegistry";
import { getUsageSummary, isApproachingLimit } from "@/lib/features/usageTracking";
import { Progress } from "@/components/ui/progress";

export default function AISettings() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const { data: tenantPlan } = useTenantPlan();

  // Fetch AI settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ["ai-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("ai_settings")
        .select("id, tenant_id, summaries_enabled, templates_enabled, heuristics_enabled, ocr_enabled, speech_enabled, study_aids_enabled, student_privacy_mode, default_tts_language, default_stt_language, created_at, updated_at")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching AI settings:", error);
        throw error;
      }

      // Create default settings if none exist
      if (!data) {
        const { data: newSettings, error: insertError } = await supabase
          .from("ai_settings")
          .insert({
            tenant_id: profile.tenant_id,
            summaries_enabled: true,
            templates_enabled: true,
            heuristics_enabled: true,
            ocr_enabled: true,
            speech_enabled: true,
            study_aids_enabled: true,
            student_privacy_mode: true,
            default_tts_language: "en-US",
            default_stt_language: "en-US",
          })
          .select()
          .single();

        if (insertError) throw insertError;
        return newSettings;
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
      // Get plan code from tenant plan
      const planCode = tenantPlan.plan_tier as PlanCode;
      return await getUsageSummary(profile.tenant_id, planCode);
    },
    enabled: !!profile?.tenant_id && !!tenantPlan?.plan_tier,
  });

  // Update settings mutation
  const updateSettings = useMutation({
    mutationFn: async (updates: Partial<typeof settings>) => {
      if (!profile?.tenant_id) {
        toast({
          title: "Configuration Error",
          description: "Unable to save settings: School information not found.",
          variant: "destructive",
        });
        return;
      }

      const { error } = await supabase
        .from("ai_settings")
        .update(updates)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-settings"] });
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
    await updateSettings.mutateAsync({ [key]: value });
    setIsSaving(false);
  };

  const handleLanguageChange = async (key: string, value: string) => {
    setIsSaving(true);
    await updateSettings.mutateAsync({ [key]: value });
    setIsSaving(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin" />
      </div>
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
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">AI Features</h1>
        <p className="text-muted-foreground">
          Configure AI features and privacy settings for your institution
        </p>
      </div>

      {/* Privacy Warning */}
      <Alert>
        <SecurityIcon className="h-4 w-4" />
        <AlertTitle>Local Processing Only</AlertTitle>
        <AlertDescription>
          All AI features run locally on your devices or on our secure edge network.
          No data is sent to external AI services. Your data stays private.
        </AlertDescription>
      </Alert>

      {/* Usage Summary */}
      {usageSummary && usageSummary.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Usage</CardTitle>
            <CardDescription>
              Track your AI feature usage against plan limits
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {usageSummary.map((item) => {
              const isNearLimit = item.limit ? isApproachingLimit(item.current, item.limit) : false;

              return (
                <div key={item.featureKey} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{item.featureKey}</span>
                    <span className="text-muted-foreground">
                      {item.current} / {item.limit || "∞"}
                    </span>
                  </div>
                  {item.limit && (
                    <>
                      <Progress value={item.percentUsed} />
                      {isNearLimit && (
                        <p className="text-xs text-warning flex items-center gap-1">
                          <WarningIcon className="h-3 w-3" />
                          Approaching limit ({item.percentUsed}% used)
                        </p>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Feature Categories */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            AI Features
          </CardTitle>
          <CardDescription>
            Enable or disable AI features (within your plan limits)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <Label className="text-base font-semibold">Summaries & Insights</Label>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="summaries">Summaries & Digests</Label>
                <p className="text-sm text-muted-foreground">
                  Weekly digests and micro-insights
                </p>
              </div>
              <Switch
                id="summaries"
                checked={(settings as { summaries_enabled?: boolean | null })?.summaries_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("summaries_enabled", checked)}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label className="text-base font-semibold">Templates & Writing Aids</Label>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="templates">Templates & Rewrites</Label>
                <p className="text-sm text-muted-foreground">
                  Announcement templates, lesson plan rewrites, comment banks
                </p>
              </div>
              <Switch
                id="templates"
                checked={(settings as { templates_enabled?: boolean | null })?.templates_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("templates_enabled", checked)}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label className="text-base font-semibold">Analytics & Heuristics</Label>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="heuristics">Anomaly Detection & Risk Radar</Label>
                <p className="text-sm text-muted-foreground">
                  Outlier detection, risk patterns, timetable conflicts
                </p>
              </div>
              <Switch
                id="heuristics"
                checked={(settings as { heuristics_enabled?: boolean | null })?.heuristics_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("heuristics_enabled", checked)}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label className="text-base font-semibold">OCR (Optical Character Recognition)</Label>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="ocr">Mark Sheet OCR</Label>
                <p className="text-sm text-muted-foreground">
                  Scan mark sheets and convert to digital (requires human review)
                </p>
              </div>
              <Switch
                id="ocr"
                checked={(settings as { ocr_enabled?: boolean | null })?.ocr_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("ocr_enabled", checked)}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label className="text-base font-semibold">Speech Features</Label>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="speech">Text-to-Speech & Speech-to-Text</Label>
                <p className="text-sm text-muted-foreground">
                  Read-aloud and voice dictation (browser-based)
                </p>
              </div>
              <Switch
                id="speech"
                checked={(settings as { speech_enabled?: boolean | null })?.speech_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("speech_enabled", checked)}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label className="text-base font-semibold">Study Aids</Label>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="study">Flashcards, Cloze Tests, Study Planner</Label>
                <p className="text-sm text-muted-foreground">
                  Student learning tools
                </p>
              </div>
              <Switch
                id="study"
                checked={(settings as { study_aids_enabled?: boolean | null })?.study_aids_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("study_aids_enabled", checked)}
                disabled={isSaving}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SecurityIcon className="h-5 w-5" />
            Privacy & Safety
          </CardTitle>
          <CardDescription>
            Protect student data and ensure safe AI usage
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="privacy">Student Privacy Mode</Label>
              <p className="text-sm text-muted-foreground">
                Blur faces and hide names in projected views
              </p>
            </div>
            <Switch
              id="privacy"
              checked={(settings as { student_privacy_mode?: boolean | null })?.student_privacy_mode ?? true}
              onCheckedChange={(checked) => handleToggle("student_privacy_mode", checked)}
              disabled={isSaving}
            />
          </div>
        </CardContent>
      </Card>

      {/* Language Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TranslateIcon className="h-5 w-5" />
            Language Preferences
          </CardTitle>
          <CardDescription>
            Configure default languages for speech features
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tts-lang">Text-to-Speech Language</Label>
            <Select
              value={(settings as { default_tts_language?: string | null })?.default_tts_language || "en-US"}
              onValueChange={(value) => handleLanguageChange("default_tts_language", value)}
            >
              <SelectTrigger id="tts-lang">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="es-ES">Spanish</SelectItem>
                <SelectItem value="fr-FR">French</SelectItem>
                <SelectItem value="de-DE">German</SelectItem>
                <SelectItem value="sw-KE">Swahili</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="stt-lang">Speech-to-Text Language</Label>
            <Select
              value={(settings as { default_stt_language?: string | null })?.default_stt_language || "en-US"}
              onValueChange={(value) => handleLanguageChange("default_stt_language", value)}
            >
              <SelectTrigger id="stt-lang">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="es-ES">Spanish</SelectItem>
                <SelectItem value="fr-FR">French</SelectItem>
                <SelectItem value="de-DE">German</SelectItem>
                <SelectItem value="sw-KE">Swahili</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Available Features List */}
      <Card>
        <CardHeader>
          <CardTitle>Available AI Features</CardTitle>
          <CardDescription>
            Features included in your current plan
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2">
            {aiFeatures.map((feature) => (
              <div
                key={feature.feature_id}
                className="flex items-start gap-3 p-3 rounded-lg border"
              >
                <Brain className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">{feature.label}</p>
                  <p className="text-sm text-muted-foreground">
                    {feature.description}
                  </p>
                  {feature.processing && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Processing: {feature.processing === "local" ? "On-device" : "Secure Edge"}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
