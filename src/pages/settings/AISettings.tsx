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
import { fetchAISettingsDetailed, upsertAISettingsDetailed, updateAISettingsDetailed } from "@/lib/api/settings";
import { useTenantPlan } from "@/hooks/usePlanGating";
import type { PlanCode } from "@/lib/features/planMatrix";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getFeaturesByCategory } from "@/lib/features/featureRegistry";
import { getUsageSummary, isApproachingLimit } from "@/lib/features/usageTracking";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";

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

      const data = await fetchAISettingsDetailed();

      if (!data) {
        return await upsertAISettingsDetailed({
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
        });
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

      await updateAISettingsDetailed(updates);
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
      </Box>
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

      {/* Usage Summary */}
      {usageSummary && usageSummary.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Usage</CardTitle>
            <CardDescription>
              Track your AI feature usage against plan limits
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {usageSummary.map((item) => {
              const isNearLimit = item.limit ? isApproachingLimit(item.current, item.limit) : false;

              return (
                <Box key={item.featureKey} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ fontWeight: 500 }}>{item.featureKey}</Box>
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                      {item.current} / {item.limit || "∞"}
                    </Box>
                  </Box>
                  {item.limit && (
                    <>
                      <Progress value={item.percentUsed} />
                      {isNearLimit && (
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'warning.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <WarningIcon sx={{ height: 12, width: 12 }} />
                          Approaching limit ({item.percentUsed}% used)
                        </Box>
                      )}
                    </>
                  )}
                </Box>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Feature Categories */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Brain sx={{ height: 20, width: 20 }} />
            AI Features
          </CardTitle>
          <CardDescription>
            Enable or disable AI features (within your plan limits)
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Summaries & Insights</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="summaries">Summaries & Digests</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Weekly digests and micro-insights
                </Box>
              </Box>
              <Switch
                id="summaries"
                checked={(settings as { summaries_enabled?: boolean | null })?.summaries_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("summaries_enabled", checked)}
                disabled={isSaving}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Templates & Writing Aids</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="templates">Templates & Rewrites</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Announcement templates, lesson plan rewrites, comment banks
                </Box>
              </Box>
              <Switch
                id="templates"
                checked={(settings as { templates_enabled?: boolean | null })?.templates_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("templates_enabled", checked)}
                disabled={isSaving}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Analytics & Heuristics</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="heuristics">Anomaly Detection & Risk Radar</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Outlier detection, risk patterns, timetable conflicts
                </Box>
              </Box>
              <Switch
                id="heuristics"
                checked={(settings as { heuristics_enabled?: boolean | null })?.heuristics_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("heuristics_enabled", checked)}
                disabled={isSaving}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>OCR (Optical Character Recognition)</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="ocr">Mark Sheet OCR</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Scan mark sheets and convert to digital (requires human review)
                </Box>
              </Box>
              <Switch
                id="ocr"
                checked={(settings as { ocr_enabled?: boolean | null })?.ocr_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("ocr_enabled", checked)}
                disabled={isSaving}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Speech Features</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="speech">Text-to-Speech & Speech-to-Text</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Read-aloud and voice dictation (browser-based)
                </Box>
              </Box>
              <Switch
                id="speech"
                checked={(settings as { speech_enabled?: boolean | null })?.speech_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("speech_enabled", checked)}
                disabled={isSaving}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Study Aids</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="study">Flashcards, Cloze Tests, Study Planner</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Student learning tools
                </Box>
              </Box>
              <Switch
                id="study"
                checked={(settings as { study_aids_enabled?: boolean | null })?.study_aids_enabled ?? true}
                onCheckedChange={(checked) => handleToggle("study_aids_enabled", checked)}
                disabled={isSaving}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SecurityIcon sx={{ height: 20, width: 20 }} />
            Privacy & Safety
          </CardTitle>
          <CardDescription>
            Protect student data and ensure safe AI usage
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="privacy">Student Privacy Mode</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Blur faces and hide names in projected views
              </Box>
            </Box>
            <Switch
              id="privacy"
              checked={(settings as { student_privacy_mode?: boolean | null })?.student_privacy_mode ?? true}
              onCheckedChange={(checked) => handleToggle("student_privacy_mode", checked)}
              disabled={isSaving}
            />
          </Box>
        </CardContent>
      </Card>

      {/* Language Settings */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TranslateIcon sx={{ height: 20, width: 20 }} />
            Language Preferences
          </CardTitle>
          <CardDescription>
            Configure default languages for speech features
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>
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
          <Box sx={{ display: 'grid', gap: 1 }}>
            {aiFeatures.map((feature) => (
              <Box
                key={feature.feature_id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
                <Brain sx={{ height: 20, width: 20, color: 'primary.main', mt: 0.25 }} />
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{feature.label}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {feature.description}
                  </Box>
                  {feature.processing && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      Processing: {feature.processing === "local" ? "On-device" : "Secure Edge"}
                    </Box>
                  )}
                </div>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
