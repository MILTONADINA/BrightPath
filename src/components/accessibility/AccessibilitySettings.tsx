/**
 * Accessibility Settings Component
 * High contrast, text resizing, reduced motion
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessibilityIcon from "@mui/icons-material/Accessibility";
import OpenWithIcon from "@mui/icons-material/OpenWith";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAccessibility } from "@/hooks/useAccessibility";
import { Box } from "@mui/material";

export function AccessibilitySettings() {
  const { preferences, updatePreference, isUpdating } = useAccessibility();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <AccessibilityIcon sx={{ height: 24, width: 24 }} />
          Accessibility Settings
        </Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Customize the interface to meet your accessibility needs
        </Box>
      </div>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <VisibilityIcon sx={{ height: 20, width: 20 }} />
            High Contrast Mode
          </CardTitle>
          <CardDescription>
            Increase contrast for better visibility
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="high-contrast">Enable High Contrast</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Improves visibility by increasing color contrast throughout the interface
              </Box>
            </Box>
            <Switch
              id="high-contrast"
              checked={preferences.high_contrast}
              onCheckedChange={(checked) =>
                updatePreference({ high_contrast: checked })
              }
              disabled={isUpdating}
            />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TextFieldsIcon sx={{ height: 20, width: 20 }} />
            Large Text
          </CardTitle>
          <CardDescription>
            Enable larger text throughout the interface
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="large-text">Enable Large Text</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Increases text size throughout the interface for better readability
              </Box>
            </Box>
            <Switch
              id="large-text"
              checked={preferences.large_text}
              onCheckedChange={(checked) =>
                updatePreference({ large_text: checked })
              }
              disabled={isUpdating}
            />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <OpenWithIcon sx={{ height: 20, width: 20 }} />
            Reduced Motion
          </CardTitle>
          <CardDescription>
            Reduce animations and transitions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="reduced-motion">Enable Reduced Motion</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Minimizes animations and transitions for users sensitive to motion
              </Box>
            </Box>
            <Switch
              id="reduced-motion"
              checked={preferences.reduce_motion}
              onCheckedChange={(checked) =>
                updatePreference({ reduce_motion: checked })
              }
              disabled={isUpdating}
            />
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

