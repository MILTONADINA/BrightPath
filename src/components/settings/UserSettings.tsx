import { useState } from "react";
import CameraAltIcon from "@mui/icons-material/CameraAlt";
import PersonIcon from "@mui/icons-material/Person";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  AFRICAN_CURRENCIES,
  AFRICAN_TIMEZONES,
  AFRICAN_LANGUAGES,
} from "@/lib/constants/countries";

export function UserSettings() {
  const { PersonIcon, profile } = useAuth();
  const [settings, setSettings] = useState({
    // Personal Information
    fullName: profile?.full_name || "",
    email: profile?.email || "",
    phone: profile?.phone || "",

    // Preferences
    language: "English",
    timezone: "Africa/Nairobi",
    dateFormat: "DD/MM/YYYY",
    currency: "KES",

    // Notifications
    emailNotifications: true,
    smsNotifications: true,
    pushNotifications: true,
    marketingEmails: false,

    // Privacy
    profileVisibility: "school",
    dataSharing: false,
    analyticsTracking: true,
  });

  const handleSave = async () => {
    if (!user) {
      toast.error("User not authenticated");
      return;
    }

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: settings.fullName,
          phone: settings.phone,
        })
        .eq("id", user.id);

      if (error) throw error;

      toast.success("User settings saved successfully");
    } catch (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error("Failed to save user settings:", error);
      });
      toast.error("Failed to save settings");
    }
  };

  return (
    <div className="space-y-4 sm:space-y-3 md:space-y-6">
      {/* Profile Information */}
      <Card>
        <CardHeader className="p-4 sm:p-5 md:p-6">
          <CardTitle className="flex items-center gap-2 sm:gap-1.5 text-lg sm:text-base md:text-xl">
            <PersonIcon className="h-4 w-4 sm:h-3 sm:w-3 md:h-5 md:w-5" />
            Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-3 p-4 sm:p-5 md:p-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-3">
            <div className="h-16 w-16 sm:h-14 sm:w-14 md:h-20 md:w-20 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <PersonIcon className="h-8 w-8 sm:h-7 sm:w-7 md:h-10 md:w-10 text-primary" />
            </div>
            <div className="text-center sm:text-left">
              <Button
                variant="outline"
                size="sm"
                className="h-9 sm:h-8 md:h-10 min-h-[44px] sm:min-h-[40px] touch-manipulation"
              >
                <CameraAltIcon className="h-4 w-4 sm:h-3 sm:w-3 mr-2" />
                Change Photo
              </Button>
              <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground mt-1">
                JPG, PNG or GIF. Max size 2MB.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:space-y-1.5">
              <Label
                htmlFor="fullName"
                className="text-sm sm:text-xs md:text-sm"
              >
                Full Name
              </Label>
              <Input
                id="fullName"
                value={settings.fullName}
                onChange={(e) =>
                  setSettings({ ...settings, fullName: e.target.value })
                }
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="email" className="text-sm sm:text-xs md:text-sm">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={settings.email}
                onChange={(e) =>
                  setSettings({ ...settings, email: e.target.value })
                }
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:gap-3 md:grid-cols-2">
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="phone" className="text-sm sm:text-xs md:text-sm">
                Phone
              </Label>
              <Input
                id="phone"
                value={settings.phone}
                onChange={(e) =>
                  setSettings({ ...settings, phone: e.target.value })
                }
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader className="p-4 sm:p-5 md:p-6">
          <CardTitle className="text-lg sm:text-base md:text-xl">
            Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-3 p-4 sm:p-5 md:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="language" className="text-sm md:text-base">
                Language
              </Label>
              <Select
                value={settings.language}
                onValueChange={(value) =>
                  setSettings({ ...settings, language: value })
                }
              >
                <SelectTrigger id="language" className="h-10 md:h-11">
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <ScrollArea className="h-[200px]">
                    {AFRICAN_LANGUAGES.map((lang) => (
                      <SelectItem key={lang.code} value={lang.name}>
                        {lang.name}
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="timezone" className="text-sm md:text-base">
                Timezone
              </Label>
              <Select
                value={settings.timezone}
                onValueChange={(value) =>
                  setSettings({ ...settings, timezone: value })
                }
              >
                <SelectTrigger id="timezone" className="h-10 md:h-11">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <ScrollArea className="h-[300px]">
                    {AFRICAN_TIMEZONES.map((tz) => (
                      <SelectItem key={tz.value} value={tz.value}>
                        {tz.label}
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="dateFormat">Date Format</Label>
              <Select
                value={settings.dateFormat}
                onValueChange={(value) =>
                  setSettings({ ...settings, dateFormat: value })
                }
              >
                <SelectTrigger id="dateFormat">
                  <SelectValue placeholder="Select date format" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                  <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                  <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                  <SelectItem value="DD-MM-YYYY">DD-MM-YYYY</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency" className="text-sm md:text-base">
                Currency
              </Label>
              <Select
                value={settings.currency}
                onValueChange={(value) =>
                  setSettings({ ...settings, currency: value })
                }
              >
                <SelectTrigger id="currency" className="h-10 md:h-11">
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <ScrollArea className="h-[300px]">
                    {AFRICAN_CURRENCIES.map((currency) => (
                      <SelectItem key={currency.code} value={currency.code}>
                        {currency.code} - {currency.name}
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Email Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive notifications via email
                </p>
              </div>
              <Switch
                checked={settings.emailNotifications}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, emailNotifications: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>SMS Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive notifications via SMS
                </p>
              </div>
              <Switch
                checked={settings.smsNotifications}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, smsNotifications: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Push Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive push notifications
                </p>
              </div>
              <Switch
                checked={settings.pushNotifications}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, pushNotifications: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Marketing Emails</Label>
                <p className="text-sm text-muted-foreground">
                  Receive marketing and promotional emails
                </p>
              </div>
              <Switch
                checked={settings.marketingEmails}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, marketingEmails: checked })
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Privacy Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Profile Visibility</Label>
                <p className="text-sm text-muted-foreground">
                  Control who can see your profile
                </p>
              </div>
              <Select
                value={settings.profileVisibility}
                onValueChange={(value) =>
                  setSettings({ ...settings, profileVisibility: value })
                }
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="public">Public</SelectItem>
                  <SelectItem value="school">School Only</SelectItem>
                  <SelectItem value="private">Private</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Data Sharing</Label>
                <p className="text-sm text-muted-foreground">
                  Allow data sharing for research purposes
                </p>
              </div>
              <Switch
                checked={settings.dataSharing}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, dataSharing: checked })
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Analytics Tracking</Label>
                <p className="text-sm text-muted-foreground">
                  Help improve the platform with usage analytics
                </p>
              </div>
              <Switch
                checked={settings.analyticsTracking}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, analyticsTracking: checked })
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end sticky bottom-0 py-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <Button onClick={handleSave} className="w-full sm:w-auto h-11 md:h-10">
          <SaveIcon className="h-4 w-4 mr-2" />
          Save Settings
        </Button>
      </div>
    </div>
  );
}
