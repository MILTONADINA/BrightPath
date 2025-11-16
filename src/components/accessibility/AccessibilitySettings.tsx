/**
 * Accessibility Settings Component
 * High contrast, text resizing, reduced motion
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccessibility } from "@/hooks/useAccessibility";
import { Accessibility, Eye, Type, Move } from "lucide-react";

export function AccessibilitySettings() {
  const { preferences, updatePreference, isUpdating } = useAccessibility();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Accessibility className="h-6 w-6" />
          Accessibility Settings
        </h2>
        <p className="text-muted-foreground">
          Customize the interface to meet your accessibility needs
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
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
            <Type className="h-5 w-5" />
            Text Size
          </CardTitle>
          <CardDescription>
            Adjust the size of text throughout the interface
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="text-size">Text Size</Label>
            <Select
              value={preferences.text_size}
              onValueChange={(value: "small" | "medium" | "large" | "xlarge") =>
                updatePreference({ text_size: value })
              }
              disabled={isUpdating}
            >
              <SelectTrigger id="text-size">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="small">Small</SelectItem>
                <SelectItem value="medium">Medium (Default)</SelectItem>
                <SelectItem value="large">Large</SelectItem>
                <SelectItem value="xlarge">Extra Large</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Changes apply immediately to all text in the interface
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Move className="h-5 w-5" />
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
              checked={preferences.reduced_motion}
              onCheckedChange={(checked) =>
                updatePreference({ reduced_motion: checked })
              }
              disabled={isUpdating}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

