/**
 * AI Settings - Feature Toggles Card
 * Toggle AI features on/off and view available features
 */

import SecurityIcon from "@mui/icons-material/Security";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";

interface FeatureToggle {
  sectionLabel: string;
  id: string;
  settingsKey: string;
  label: string;
  description: string;
}

const FEATURE_TOGGLES: FeatureToggle[] = [
  { sectionLabel: "Summaries & Insights", id: "summaries", settingsKey: "summaries_enabled", label: "Summaries & Digests", description: "Weekly digests and micro-insights" },
  { sectionLabel: "Templates & Writing Aids", id: "templates", settingsKey: "templates_enabled", label: "Templates & Rewrites", description: "Announcement templates, lesson plan rewrites, comment banks" },
  { sectionLabel: "Analytics & Heuristics", id: "heuristics", settingsKey: "heuristics_enabled", label: "Anomaly Detection & Risk Radar", description: "Outlier detection, risk patterns, timetable conflicts" },
  { sectionLabel: "OCR (Optical Character Recognition)", id: "ocr", settingsKey: "ocr_enabled", label: "Mark Sheet OCR", description: "Scan mark sheets and convert to digital (requires human review)" },
  { sectionLabel: "Speech Features", id: "speech", settingsKey: "speech_enabled", label: "Text-to-Speech & Speech-to-Text", description: "Read-aloud and voice dictation (browser-based)" },
  { sectionLabel: "Study Aids", id: "study", settingsKey: "study_aids_enabled", label: "Flashcards, Cloze Tests, Study Planner", description: "Student learning tools" },
];

interface AISettingsFeatureTogglesProps {
  settings: Record<string, unknown> | null;
  onToggle: (key: string, value: boolean) => void;
  isSaving: boolean;
}

export function AISettingsFeatureToggles({ settings, onToggle, isSaving }: AISettingsFeatureTogglesProps) {
  return (
    <>
      {/* Feature Categories */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            AI Features
          </CardTitle>
          <CardDescription>
            Enable or disable AI features (within your plan limits)
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {FEATURE_TOGGLES.map((toggle) => (
            <Box key={toggle.id} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>{toggle.sectionLabel}</Label>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor={toggle.id}>{toggle.label}</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {toggle.description}
                  </Box>
                </Box>
                <Switch
                  id={toggle.id}
                  checked={(settings as Record<string, boolean | null>)?.[toggle.settingsKey] ?? true}
                  onCheckedChange={(checked) => onToggle(toggle.settingsKey, checked)}
                  disabled={isSaving}
                />
              </Box>
            </Box>
          ))}
        </CardContent>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SecurityIcon sx={{ height: 20, width: 20 }} />
            Privacy &amp; Safety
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
              onCheckedChange={(checked) => onToggle("student_privacy_mode", checked)}
              disabled={isSaving}
            />
          </Box>
        </CardContent>
      </Card>
    </>
  );
}
