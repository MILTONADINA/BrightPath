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
import Box from "@mui/material/Box";

export default function AccessibilitySettingsPage() {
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Accessibility Settings" description="Manage your accessibility preferences" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Settings</CardTitle>
            <AccessibilityNewIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{enabledCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Large Text</CardTitle>
            <TextFieldsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{preferences.large_text ? "On" : "Off"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>High Contrast</CardTitle>
            <ContrastIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{preferences.high_contrast ? "On" : "Off"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Preferences</CardTitle><CardDescription>Customize your accessibility experience</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {settings.map((setting) => {
            const Icon = setting.icon;
            return (
              <Box key={setting.key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'gray.50', borderRadius: '8px' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Icon className={`h-6 w-6 ${setting.color}`} />
                  <div>
                    <Label sx={{ fontWeight: 500 }}>{setting.label}</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{setting.description}</Box>
                  </div>
                </Box>
                <Switch 
                  checked={!!preferences[setting.key as keyof typeof preferences]} 
                  onCheckedChange={(checked) => updatePreference({ [setting.key]: checked })}
                  disabled={isUpdating}
                />
              </Box>
            );
          })}
        </CardContent>
      </Card>
    </Box>
  );
}
