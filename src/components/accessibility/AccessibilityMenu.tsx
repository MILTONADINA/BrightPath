/**
 * Accessibility Menu Component
 * Provides quick access to accessibility settings
 */

import { Button } from "@/components/ui/button";
import BoltIcon from "@mui/icons-material/Bolt";
import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import KeyboardIcon from "@mui/icons-material/Keyboard";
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
import { useAccessibility, AccessibilityPreferences } from "@/hooks/useAccessibility";

export function AccessibilityMenu() {
  const { preferences, updatePreference, isUpdating } = useAccessibility();

  const toggleSetting = (key: keyof AccessibilityPreferences) => {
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
          <VisibilityIcon className="h-4 w-4" />
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Accessibility Settings</SheetTitle>
          <SheetDescription>
            Customize the interface to meet your accessibility needs
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 mt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <VisibilityIcon className="h-4 w-4" />
              <Label htmlFor="high-contrast">High Contrast</Label>
            </div>
            <Switch
              id="high-contrast"
              checked={preferences?.high_contrast || false}
              onCheckedChange={() => toggleSetting('high_contrast')}
              disabled={isUpdating}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <TextFieldsIcon className="h-4 w-4" />
              <Label htmlFor="large-text">Large Text</Label>
            </div>
            <Switch
              id="large-text"
              checked={preferences?.large_text || false}
              onCheckedChange={() => toggleSetting('large_text')}
              disabled={isUpdating}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <BoltIcon className="h-4 w-4" />
              <Label htmlFor="reduced-motion">Reduced Motion</Label>
            </div>
            <Switch
              id="reduced-motion"
              checked={preferences?.reduce_motion || false}
              onCheckedChange={() => toggleSetting('reduce_motion')}
              disabled={isUpdating}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CenterFocusStrongIcon className="h-4 w-4" />
              <Label htmlFor="focus-indicators">Focus Indicators</Label>
            </div>
            <Switch
              id="focus-indicators"
              checked={preferences?.focus_indicators || true}
              onCheckedChange={() => toggleSetting('focus_indicators')}
              disabled={isUpdating}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <KeyboardIcon className="h-4 w-4" />
              <Label htmlFor="keyboard-nav">Keyboard Navigation</Label>
            </div>
            <Switch
              id="keyboard-nav"
              checked={preferences?.keyboard_navigation || true}
              onCheckedChange={() => toggleSetting('keyboard_navigation')}
              disabled={isUpdating}
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
