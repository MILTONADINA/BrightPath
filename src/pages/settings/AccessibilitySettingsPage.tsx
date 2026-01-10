/**
 * Accessibility Settings Page
 * Manage accessibility preferences
 */

import AccessibilityNewIcon from "@mui/icons-material/AccessibilityNew";
import { ErrorState } from "@/components/shared/ErrorState";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import ContrastIcon from "@mui/icons-material/Contrast";
import SlowMotionVideoIcon from "@mui/icons-material/SlowMotionVideo";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAccessibility } from "@/hooks/useAccessibility";
import { useTranslation } from "react-i18next";

export default function AccessibilitySettingsPage() {
  const { t } = useTranslation('pages');
  const { preferences, isLoading, updatePreference, isUpdating, error } = useAccessibility();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const settings = [
    { key: "large_text", label: "Large Text", description: "Increase text size for better readability", icon: TextFieldsIcon, color: "text-blue-500" },
    { key: "high_contrast", label: "High Contrast", description: "Enable high contrast mode", icon: ContrastIcon, color: "text-purple-500" },
    { key: "focus_indicators", label: "Focus Indicators", description: "Show visible focus indicators", icon: AccessibilityNewIcon, color: "text-green-500" },
    { key: "keyboard_navigation", label: "Keyboard Navigation", description: "Enable keyboard navigation support", icon: AccessibilityNewIcon, color: "text-orange-500" },
    { key: "screen_reader_optimized", label: "Screen Reader", description: "Optimize for screen readers", icon: AccessibilityNewIcon, color: "text-cyan-500" },
    { key: "reduce_motion", label: "Reduce Motion", description: "Reduce animations and motion", icon: SlowMotionVideoIcon, color: "text-red-500" },
  ];

  const enabledCount = settings.filter(s => preferences[s.key as keyof typeof preferences]).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Accessibility Settings" description="Manage your accessibility preferences" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Settings</CardTitle>
            <AccessibilityNewIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{enabledCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Large Text</CardTitle>
            <TextFieldsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{preferences.large_text ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Contrast</CardTitle>
            <ContrastIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{preferences.high_contrast ? "On" : "Off"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Preferences</CardTitle><CardDescription>Customize your accessibility experience</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          {settings.map((setting) => {
            const Icon = setting.icon;
            return (
              <div key={setting.key} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-4">
                  <Icon className={`h-6 w-6 ${setting.color}`} />
                  <div>
                    <Label className="font-medium">{setting.label}</Label>
                    <p className="text-sm text-muted-foreground">{setting.description}</p>
                  </div>
                </div>
                <Switch 
                  checked={!!preferences[setting.key as keyof typeof preferences]} 
                  onCheckedChange={(checked) => updatePreference({ [setting.key]: checked })}
                  disabled={isUpdating}
                />
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
