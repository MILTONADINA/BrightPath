/**
 * Accessibility Settings Page
 * Comprehensive accessibility configuration
 */

import { useAccessibility } from "@/hooks/useAccessibility";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Eye, Type, Zap, Focus, Keyboard, Volume2 } from "lucide-react";

export default function AccessibilitySettings() {
  const { preferences, updatePreferences, isUpdating } = useAccessibility();

  const toggleSetting = (key: keyof typeof preferences) => {
    if (!preferences) return;
    updatePreferences({ [key]: !preferences[key] });
  };

  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-4xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-4xl sm:text-3xl font-bold">Accessibility Settings</h1>
        <p className="text-lg sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Configure the interface to meet your accessibility needs
        </p>
      </div>

      <div className="space-y-8 sm:space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Visual Preferences</CardTitle>
            <CardDescription>
              Adjust visual elements for better readability
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8 sm:space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center space-x-4 sm:space-x-3 flex-1">
                <Eye className="h-7 w-7 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="high-contrast" className="text-base sm:text-sm">High Contrast Mode</Label>
                  <p className="text-base sm:text-sm text-muted-foreground">
                    Increase contrast between text and background
                  </p>
                </div>
              </div>
              <Switch
                id="high-contrast"
                checked={preferences?.high_contrast || false}
                onCheckedChange={() => toggleSetting('high_contrast')}
                disabled={isUpdating}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center space-x-4 sm:space-x-3 flex-1">
                <Type className="h-7 w-7 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="large-text" className="text-base sm:text-sm">Large Text</Label>
                  <p className="text-base sm:text-sm text-muted-foreground">
                    Increase font size throughout the interface
                  </p>
                </div>
              </div>
              <Switch
                id="large-text"
                checked={preferences?.large_text || false}
                onCheckedChange={() => toggleSetting('large_text')}
                disabled={isUpdating}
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
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center space-x-4 sm:space-x-3 flex-1">
                <Zap className="h-7 w-7 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="reduced-motion" className="text-base sm:text-sm">Reduced Motion</Label>
                  <p className="text-base sm:text-sm text-muted-foreground">
                    Minimize animations and transitions
                  </p>
                </div>
              </div>
              <Switch
                id="reduced-motion"
                checked={preferences?.reduced_motion || false}
                onCheckedChange={() => toggleSetting('reduced_motion')}
                disabled={isUpdating}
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
          <CardContent className="space-y-8 sm:space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center space-x-4 sm:space-x-3 flex-1">
                <Focus className="h-7 w-7 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="focus-indicators" className="text-base sm:text-sm">Focus Indicators</Label>
                  <p className="text-base sm:text-sm text-muted-foreground">
                    Show visible outlines around focused elements
                  </p>
                </div>
              </div>
              <Switch
                id="focus-indicators"
                checked={preferences?.focus_indicators || true}
                onCheckedChange={() => toggleSetting('focus_indicators')}
                disabled={isUpdating}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center space-x-4 sm:space-x-3 flex-1">
                <Keyboard className="h-7 w-7 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="keyboard-nav" className="text-base sm:text-sm">Enhanced Keyboard Navigation</Label>
                  <p className="text-base sm:text-sm text-muted-foreground">
                    Enable keyboard shortcuts and navigation aids
                  </p>
                </div>
              </div>
              <Switch
                id="keyboard-nav"
                checked={preferences?.keyboard_navigation || true}
                onCheckedChange={() => toggleSetting('keyboard_navigation')}
                disabled={isUpdating}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center space-x-4 sm:space-x-3 flex-1">
                <Volume2 className="h-7 w-7 sm:h-5 sm:w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <Label htmlFor="screen-reader" className="text-base sm:text-sm">Screen Reader Optimizations</Label>
                  <p className="text-base sm:text-sm text-muted-foreground">
                    Optimize interface for screen reader users
                  </p>
                </div>
              </div>
              <Switch
                id="screen-reader"
                checked={preferences?.screen_reader_mode || false}
                onCheckedChange={() => toggleSetting('screen_reader_mode')}
                disabled={isUpdating}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
