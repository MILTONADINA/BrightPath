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

export function AccessibilitySettings() {
  const { preferences, updatePreference, isUpdating } = useAccessibility();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <AccessibilityIcon className="h-6 w-6" />
          Accessibility Settings
        </h2>
        <p className="text-muted-foreground">
          Customize the interface to meet your accessibility needs
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <VisibilityIcon className="h-5 w-5" />
            High Contrast Mode
          </CardTitle>
          <CardDescription>
            Increase contrast for better visibility
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="high-contrast">Enable High Contrast</Label>
              <p className="text-sm text-muted-foreground">
                Improves visibility by increasing color contrast throughout the interface
              </p>
            </div>
            <Switch
              id="high-contrast"
              checked={preferences.high_contrast}
              onCheckedChange={(checked) =>
                updatePreference({ high_contrast: checked })
              }
              disabled={isUpdating}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TextFieldsIcon className="h-5 w-5" />
            Large Text
          </CardTitle>
          <CardDescription>
            Enable larger text throughout the interface
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="large-text">Enable Large Text</Label>
              <p className="text-sm text-muted-foreground">
                Increases text size throughout the interface for better readability
              </p>
            </div>
            <Switch
              id="large-text"
              checked={preferences.large_text}
              onCheckedChange={(checked) =>
                updatePreference({ large_text: checked })
              }
              disabled={isUpdating}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <OpenWithIcon className="h-5 w-5" />
            Reduced Motion
          </CardTitle>
          <CardDescription>
            Reduce animations and transitions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="reduced-motion">Enable Reduced Motion</Label>
              <p className="text-sm text-muted-foreground">
                Minimizes animations and transitions for users sensitive to motion
              </p>
            </div>
            <Switch
              id="reduced-motion"
              checked={preferences.reduce_motion}
              onCheckedChange={(checked) =>
                updatePreference({ reduce_motion: checked })
              }
              disabled={isUpdating}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

