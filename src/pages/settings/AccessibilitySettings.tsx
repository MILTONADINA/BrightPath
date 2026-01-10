/**
 * Accessibility Settings
 * Configure accessibility preferences for users
 */

import SettingsAccessibilityIcon from "@mui/icons-material/SettingsAccessibility";
import { ErrorState } from "@/components/shared/ErrorState";
import TextIncreaseIcon from "@mui/icons-material/TextIncrease";
import ContrastIcon from "@mui/icons-material/Contrast";
import TouchAppIcon from "@mui/icons-material/TouchApp";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAccessibility, type AccessibilityPreferences } from "@/hooks/useAccessibility";
import { useTranslation } from "react-i18next";

export default function AccessibilitySettings() {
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
  const handleToggle = (key: keyof AccessibilityPreferences) => {
    updatePreference({ [key]: !preferences[key] });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Accessibility Settings" description="Customize your accessibility preferences" />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TextIncreaseIcon className="h-5 w-5" />
              Display
            </CardTitle>
            <CardDescription>Adjust visual display options</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Large Text</Label>
                <p className="text-sm text-muted-foreground">Increase font size throughout the app</p>
              </div>
              <Switch checked={preferences.large_text} onCheckedChange={() => handleToggle("large_text")} disabled={isUpdating} />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">High Contrast</Label>
                <p className="text-sm text-muted-foreground">Increase color contrast for better visibility</p>
              </div>
              <Switch checked={preferences.high_contrast} onCheckedChange={() => handleToggle("high_contrast")} disabled={isUpdating} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ContrastIcon className="h-5 w-5" />
              Motion & Animation
            </CardTitle>
            <CardDescription>Control motion preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Reduce Motion</Label>
                <p className="text-sm text-muted-foreground">Minimize animations and transitions</p>
              </div>
              <Switch checked={preferences.reduce_motion} onCheckedChange={() => handleToggle("reduce_motion")} disabled={isUpdating} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyboardIcon className="h-5 w-5" />
              Navigation
            </CardTitle>
            <CardDescription>Keyboard and focus options</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Focus Indicators</Label>
                <p className="text-sm text-muted-foreground">Show visible focus outlines when navigating</p>
              </div>
              <Switch checked={preferences.focus_indicators} onCheckedChange={() => handleToggle("focus_indicators")} disabled={isUpdating} />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Keyboard Navigation</Label>
                <p className="text-sm text-muted-foreground">Enable enhanced keyboard navigation</p>
              </div>
              <Switch checked={preferences.keyboard_navigation} onCheckedChange={() => handleToggle("keyboard_navigation")} disabled={isUpdating} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TouchAppIcon className="h-5 w-5" />
              Screen Reader
            </CardTitle>
            <CardDescription>Options for assistive technology</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="font-medium">Screen Reader Optimized</Label>
                <p className="text-sm text-muted-foreground">Optimize layout for screen readers</p>
              </div>
              <Switch checked={preferences.screen_reader_optimized} onCheckedChange={() => handleToggle("screen_reader_optimized")} disabled={isUpdating} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
