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
import Box from "@mui/material/Box";

export default function AccessibilitySettings() {
  const { t } = useTranslation('pages');
  const { preferences, isLoading, updatePreference, isUpdating, error } = useAccessibility();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Accessibility Settings" description="Customize your accessibility preferences" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TextIncreaseIcon sx={{ height: 20, width: 20 }} />
              Display
            </CardTitle>
            <CardDescription>Adjust visual display options</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label sx={{ fontWeight: 500 }}>Large Text</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Increase font size throughout the app</Box>
              </Box>
              <Switch checked={preferences.large_text} onCheckedChange={() => handleToggle("large_text")} disabled={isUpdating} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label sx={{ fontWeight: 500 }}>High Contrast</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Increase color contrast for better visibility</Box>
              </Box>
              <Switch checked={preferences.high_contrast} onCheckedChange={() => handleToggle("high_contrast")} disabled={isUpdating} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ContrastIcon sx={{ height: 20, width: 20 }} />
              Motion & Animation
            </CardTitle>
            <CardDescription>Control motion preferences</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label sx={{ fontWeight: 500 }}>Reduce Motion</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Minimize animations and transitions</Box>
              </Box>
              <Switch checked={preferences.reduce_motion} onCheckedChange={() => handleToggle("reduce_motion")} disabled={isUpdating} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <KeyboardIcon sx={{ height: 20, width: 20 }} />
              Navigation
            </CardTitle>
            <CardDescription>Keyboard and focus options</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label sx={{ fontWeight: 500 }}>Focus Indicators</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Show visible focus outlines when navigating</Box>
              </Box>
              <Switch checked={preferences.focus_indicators} onCheckedChange={() => handleToggle("focus_indicators")} disabled={isUpdating} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label sx={{ fontWeight: 500 }}>Keyboard Navigation</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable enhanced keyboard navigation</Box>
              </Box>
              <Switch checked={preferences.keyboard_navigation} onCheckedChange={() => handleToggle("keyboard_navigation")} disabled={isUpdating} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TouchAppIcon sx={{ height: 20, width: 20 }} />
              Screen Reader
            </CardTitle>
            <CardDescription>Options for assistive technology</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label sx={{ fontWeight: 500 }}>Screen Reader Optimized</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Optimize layout for screen readers</Box>
              </Box>
              <Switch checked={preferences.screen_reader_optimized} onCheckedChange={() => handleToggle("screen_reader_optimized")} disabled={isUpdating} />
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
