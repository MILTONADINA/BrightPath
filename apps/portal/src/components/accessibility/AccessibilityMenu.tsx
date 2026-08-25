/**
 * Accessibility Menu Component
 * Provides quick access to accessibility settings
 */

import { Button } from "@/components/ui/button";
import BoltIcon from "@mui/icons-material/Bolt";
import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAccessibility, UiAccessibilityPreferences } from "@/hooks/useAccessibility";
import { Box } from "@mui/material";

export function AccessibilityMenu() {
  const { preferences, updatePreference, isUpdating } = useAccessibility();

  // Local-only affordances live on UiAccessibilityPreferences, not the server
  // DTO type. Keyboard navigation is deliberately not exposed as a switch:
  // the browser's keyboard behavior is always available and the old setting
  // was persisted without changing any UI behavior.
  const toggleSetting = (key: keyof UiAccessibilityPreferences) => {
    if (!preferences) return;
    const currentValue = preferences[key];
    if (typeof currentValue === 'boolean') {
      updatePreference({ [key]: !currentValue });
    }
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Accessibility settings">
          <VisibilityIcon sx={{ height: 16, width: 16 }} />
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Accessibility Settings</SheetTitle>
          <SheetDescription>
            Customize the interface to meet your accessibility needs
          </SheetDescription>
        </SheetHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <VisibilityIcon sx={{ height: 16, width: 16 }} />
              <Label htmlFor="high-contrast">High Contrast</Label>
            </Box>
            <Switch
              id="high-contrast"
              checked={preferences?.high_contrast || false}
              onCheckedChange={() => toggleSetting('high_contrast')}
              disabled={isUpdating}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <TextFieldsIcon sx={{ height: 16, width: 16 }} />
              <Label htmlFor="large-text">Large Text</Label>
            </Box>
            <Switch
              id="large-text"
              checked={preferences?.large_text || false}
              onCheckedChange={() => toggleSetting('large_text')}
              disabled={isUpdating}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <BoltIcon sx={{ height: 16, width: 16 }} />
              <Label htmlFor="reduced-motion">Reduced Motion</Label>
            </Box>
            <Switch
              id="reduced-motion"
              checked={preferences?.reduce_motion || false}
              onCheckedChange={() => toggleSetting('reduce_motion')}
              disabled={isUpdating}
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <CenterFocusStrongIcon sx={{ height: 16, width: 16 }} />
              <Label htmlFor="focus-indicators">Focus Indicators</Label>
            </Box>
            <Switch
              id="focus-indicators"
              checked={preferences?.focus_indicators ?? true}
              onCheckedChange={() => toggleSetting('focus_indicators')}
              disabled={isUpdating}
            />
          </Box>
        </Box>
      </SheetContent>
    </Sheet>
  );
}
