/**
 * Accessibility Settings Page
 * Comprehensive accessibility configuration
 */

import { useState } from "react";
import BoltIcon from "@mui/icons-material/Bolt";
import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import { useAccessibility } from "@/hooks/useAccessibility";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export default function AccessibilitySettings() {
  const { preferences, updatePreference, isUpdating } = useAccessibility();
  const [darkModeStyle, setDarkModeStyle] = useState<'system' | 'gray' | 'amoled'>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('dark_mode_style');
      return (stored as 'system' | 'gray' | 'amoled') || 'system';
    }
    return 'system';
  });

  const toggleSetting = (key: keyof typeof preferences) => {
    if (!preferences) return;
    const currentValue = preferences[key];
    if (typeof currentValue === 'boolean') {
      updatePreference({ [key]: !currentValue });
    }
  };

  const handleDarkModeStyleChange = (value: string) => {
    // Note: dark_mode_style is not in user_accessibility_preferences table
    // This feature is available in accessibility_preferences table only
    // For now, we'll store it in localStorage as a workaround
    const validValue = value as 'system' | 'gray' | 'amoled';
    setDarkModeStyle(validValue);
    if (typeof window !== 'undefined') {
      localStorage.setItem('dark_mode_style', validValue);
      // Apply the style immediately
      document.documentElement.setAttribute('data-theme-style', validValue);
    }
  };

  return (
    <div className="container mx-auto px-8 sm:px-4 py-12 sm:py-8 max-w-4xl">
      <div className="mb-10 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Accessibility Settings</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-4 sm:mt-2">
          Configure the interface to meet your accessibility needs
        </p>
      </div>

      <div className="space-y-10 sm:space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Theme Preferences</CardTitle>
            <CardDescription>
              Customize dark mode appearance to your preference
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="flex items-start space-x-6 sm:space-x-3">
                <DarkModeIcon className="h-10 w-10 sm:h-5 sm:w-5 text-muted-foreground shrink-0 mt-1" />
                <div className="flex-1 space-y-4">
                  <div>
                    <Label className="text-lg sm:text-sm">Dark Mode Style</Label>
                    <p className="text-lg sm:text-sm text-muted-foreground mt-1">
                      Choose your preferred dark mode appearance
                    </p>
                  </div>
                  <RadioGroup
                    value={darkModeStyle}
                    onValueChange={handleDarkModeStyleChange}
                    disabled={isUpdating}
                    className="space-y-3"
                  >
                    <div className="flex items-center space-x-3 p-4 rounded-lg border hover:bg-muted/50 transition-colors">
                      <RadioGroupItem value="system" id="system" />
                      <Label htmlFor="system" className="flex-1 cursor-pointer text-base sm:text-sm">
                        <div className="font-medium">Follow Device Theme</div>
                        <div className="text-sm text-muted-foreground">Automatically match your system preferences</div>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-3 p-4 rounded-lg border hover:bg-muted/50 transition-colors">
                      <RadioGroupItem value="gray" id="gray" />
                      <Label htmlFor="gray" className="flex-1 cursor-pointer text-base sm:text-sm">
                        <div className="font-medium">Gray Dark Mode</div>
                        <div className="text-sm text-muted-foreground">Professional dark gray background</div>
                      </Label>
                    </div>
                    <div className="flex items-center space-x-3 p-4 rounded-lg border hover:bg-muted/50 transition-colors">
                      <RadioGroupItem value="amoled" id="amoled" />
                      <Label htmlFor="amoled" className="flex-1 cursor-pointer text-base sm:text-sm">
                        <div className="font-medium">AMOLED Black</div>
                        <div className="text-sm text-muted-foreground">Pure black for OLED screens</div>
                      </Label>
                    </div>
                  </RadioGroup>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Visual Preferences</CardTitle>
            <CardDescription>
              Adjust visual elements for better readability
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-10 sm:space-y-6">
            <div className="flex items-center justify-between gap-6 sm:gap-4">
              <div className="flex items-center space-x-6 sm:space-x-3 flex-1">
                <VisibilityIcon className="h-10 w-10 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="high-contrast" className="text-lg sm:text-sm">High Contrast Mode</Label>
                  <p className="text-lg sm:text-sm text-muted-foreground">
                    Increase contrast between text and background
                  </p>
                </div>
              </div>
              <Switch
                id="high-contrast"
                checked={preferences?.high_contrast || false}
                onCheckedChange={() => toggleSetting('high_contrast')}
                disabled={isUpdating}
                className="touch-manipulation"
              />
            </div>

            <div className="flex items-center justify-between gap-6 sm:gap-4">
              <div className="flex items-center space-x-6 sm:space-x-3 flex-1">
                <TextFieldsIcon className="h-10 w-10 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="large-text" className="text-lg sm:text-sm">Large Text</Label>
                  <p className="text-lg sm:text-sm text-muted-foreground">
                    Increase font size throughout the interface
                  </p>
                </div>
              </div>
              <Switch
                id="large-text"
                checked={preferences?.large_text || false}
                onCheckedChange={() => toggleSetting('large_text')}
                disabled={isUpdating}
                className="touch-manipulation"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Motion & Animation</CardTitle>
            <CardDescription>
              Control animations and transitions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-6 sm:gap-4">
              <div className="flex items-center space-x-6 sm:space-x-3 flex-1">
                <BoltIcon className="h-10 w-10 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="reduced-motion" className="text-lg sm:text-sm">Reduced Motion</Label>
                  <p className="text-lg sm:text-sm text-muted-foreground">
                    Minimize animations and transitions
                  </p>
                </div>
              </div>
              <Switch
                id="reduced-motion"
                checked={preferences?.reduce_motion || false}
                onCheckedChange={() => toggleSetting('reduce_motion')}
                disabled={isUpdating}
                className="touch-manipulation"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Navigation & Interaction</CardTitle>
            <CardDescription>
              Customize how you interact with the interface
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-10 sm:space-y-6">
            <div className="flex items-center justify-between gap-6 sm:gap-4">
              <div className="flex items-center space-x-6 sm:space-x-3 flex-1">
                <CenterFocusStrongIcon className="h-10 w-10 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="focus-indicators" className="text-lg sm:text-sm">Focus Indicators</Label>
                  <p className="text-lg sm:text-sm text-muted-foreground">
                    Show visible outlines around focused elements
                  </p>
                </div>
              </div>
              <Switch
                id="focus-indicators"
                checked={preferences?.focus_indicators || true}
                onCheckedChange={() => toggleSetting('focus_indicators')}
                disabled={isUpdating}
                className="touch-manipulation"
              />
            </div>

            <div className="flex items-center justify-between gap-6 sm:gap-4">
              <div className="flex items-center space-x-6 sm:space-x-3 flex-1">
                <KeyboardIcon className="h-10 w-10 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="keyboard-nav" className="text-lg sm:text-sm">Enhanced Keyboard Navigation</Label>
                  <p className="text-lg sm:text-sm text-muted-foreground">
                    Enable keyboard shortcuts and navigation aids
                  </p>
                </div>
              </div>
              <Switch
                id="keyboard-nav"
                checked={preferences?.keyboard_navigation || true}
                onCheckedChange={() => toggleSetting('keyboard_navigation')}
                disabled={isUpdating}
                className="touch-manipulation"
              />
            </div>

            <div className="flex items-center justify-between gap-6 sm:gap-4">
              <div className="flex items-center space-x-6 sm:space-x-3 flex-1">
                <VolumeUpIcon className="h-10 w-10 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="screen-reader" className="text-lg sm:text-sm">Screen Reader Optimizations</Label>
                  <p className="text-lg sm:text-sm text-muted-foreground">
                    Optimize interface for screen reader users
                  </p>
                </div>
              </div>
              <Switch
                id="screen-reader"
                checked={preferences?.screen_reader_mode || false}
                onCheckedChange={() => toggleSetting('screen_reader_mode')}
                disabled={isUpdating}
                className="touch-manipulation"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
