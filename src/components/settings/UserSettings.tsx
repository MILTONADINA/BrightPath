import { useState, useCallback, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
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

// Constants
const PHONE_PATTERN = /^[+]?[\d\s-]{7,20}$/;

interface UserSettingsState {
  // Personal Information
  fullName: string;
  phone: string;
  
  // Preferences
  language: string;
  timezone: string;
  dateFormat: string;
  currency: string;
  
  // Notifications
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;
  marketingEmails: boolean;
  
  // Privacy
  profileVisibility: string;
  dataSharing: boolean;
  analyticsTracking: boolean;
}

interface FormErrors {
  fullName?: string;
  phone?: string;
}

export function UserSettings() {
  const { profile, user } = useAuth();
  
  const initialSettings = useMemo<UserSettingsState>(() => ({
    fullName: profile?.full_name || "",
    phone: profile?.phone || "",
    language: "English",
    timezone: "Africa/Nairobi",
    dateFormat: "DD/MM/YYYY",
    currency: "KES",
    emailNotifications: true,
    smsNotifications: true,
    pushNotifications: true,
    marketingEmails: false,
    profileVisibility: "school",
    dataSharing: false,
    analyticsTracking: true,
  }), [profile?.full_name, profile?.phone]);

  const [settings, setSettings] = useState<UserSettingsState>(initialSettings);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [hasChanges, setHasChanges] = useState(false);

  // Validation
  const validateForm = useCallback((data: UserSettingsState): FormErrors => {
    const errors: FormErrors = {};
    
    if (!data.fullName.trim()) {
      errors.fullName = "Full name is required";
    } else if (data.fullName.trim().length < 2) {
      errors.fullName = "Full name must be at least 2 characters";
    }
    
    if (data.phone.trim() && !PHONE_PATTERN.test(data.phone.trim())) {
      errors.phone = "Please enter a valid phone number";
    }
    
    return errors;
  }, []);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (data: UserSettingsState) => {
      if (!user) throw new Error("User not authenticated");

      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: data.fullName.trim(),
          phone: data.phone.trim() || null,
          // Note: Other preferences would be saved to a user_preferences table
          // This is a simplified implementation
        })
        .eq("id", user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Settings saved successfully");
      setHasChanges(false);
    },
    onError: (error: Error) => {
      console.error("Failed to save user settings:", error);
      toast.error("Failed to save settings. Please try again.");
    }
  });

  const handleSave = useCallback(() => {
    const errors = validateForm(settings);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    saveMutation.mutate(settings);
  }, [settings, validateForm, saveMutation]);

  const handleInputChange = useCallback(<K extends keyof UserSettingsState>(
    field: K,
    value: UserSettingsState[K]
  ) => {
    setSettings(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
    // Clear error when user types
    if (formErrors[field as keyof FormErrors]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }));
    }
  }, [formErrors]);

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
                disabled
                aria-label="Change profile photo (coming soon)"
              >
                <CameraAltIcon className="h-4 w-4 sm:h-3 sm:w-3 mr-2" />
                Change Photo
              </Button>
              <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground mt-1">
                Photo upload coming soon
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="fullName" className="text-sm sm:text-xs md:text-sm">
                Full Name
              </Label>
              <Input
                id="fullName"
                value={settings.fullName}
                onChange={(e) => handleInputChange("fullName", e.target.value)}
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
                aria-invalid={!!formErrors.fullName}
                aria-describedby={formErrors.fullName ? "fullName-error" : undefined}
              />
              {formErrors.fullName && (
                <p id="fullName-error" className="text-sm text-destructive" role="alert">
                  {formErrors.fullName}
                </p>
              )}
            </div>
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="email" className="text-sm sm:text-xs md:text-sm">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={profile?.email || ""}
                disabled
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px] bg-muted cursor-not-allowed"
                aria-describedby="email-help"
              />
              <p id="email-help" className="text-xs text-muted-foreground">
                Email cannot be changed here. Contact support if needed.
              </p>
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
                onChange={(e) => handleInputChange("phone", e.target.value)}
                placeholder="+254 700 000 000"
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
                aria-invalid={!!formErrors.phone}
                aria-describedby={formErrors.phone ? "phone-error" : undefined}
              />
              {formErrors.phone && (
                <p id="phone-error" className="text-sm text-destructive" role="alert">
                  {formErrors.phone}
                </p>
              )}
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
                onValueChange={(value) => handleInputChange("language", value)}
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
                onValueChange={(value) => handleInputChange("timezone", value)}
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
                onValueChange={(value) => handleInputChange("dateFormat", value)}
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
                onValueChange={(value) => handleInputChange("currency", value)}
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
                <Label htmlFor="emailNotifications">Email Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive notifications via email
                </p>
              </div>
              <Switch
                id="emailNotifications"
                checked={settings.emailNotifications}
                onCheckedChange={(checked) =>
                  handleInputChange("emailNotifications", checked)
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="smsNotifications">SMS Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive notifications via SMS
                </p>
              </div>
              <Switch
                id="smsNotifications"
                checked={settings.smsNotifications}
                onCheckedChange={(checked) =>
                  handleInputChange("smsNotifications", checked)
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="pushNotifications">Push Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive push notifications
                </p>
              </div>
              <Switch
                id="pushNotifications"
                checked={settings.pushNotifications}
                onCheckedChange={(checked) =>
                  handleInputChange("pushNotifications", checked)
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="marketingEmails">Marketing Emails</Label>
                <p className="text-sm text-muted-foreground">
                  Receive marketing and promotional emails
                </p>
              </div>
              <Switch
                id="marketingEmails"
                checked={settings.marketingEmails}
                onCheckedChange={(checked) =>
                  handleInputChange("marketingEmails", checked)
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
                <Label htmlFor="profileVisibility">Profile Visibility</Label>
                <p className="text-sm text-muted-foreground">
                  Control who can see your profile
                </p>
              </div>
              <Select
                value={settings.profileVisibility}
                onValueChange={(value) =>
                  handleInputChange("profileVisibility", value)
                }
              >
                <SelectTrigger id="profileVisibility" className="w-40">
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
                <Label htmlFor="dataSharing">Data Sharing</Label>
                <p className="text-sm text-muted-foreground">
                  Allow data sharing for research purposes
                </p>
              </div>
              <Switch
                id="dataSharing"
                checked={settings.dataSharing}
                onCheckedChange={(checked) =>
                  handleInputChange("dataSharing", checked)
                }
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="analyticsTracking">Analytics Tracking</Label>
                <p className="text-sm text-muted-foreground">
                  Help improve the platform with usage analytics
                </p>
              </div>
              <Switch
                id="analyticsTracking"
                checked={settings.analyticsTracking}
                onCheckedChange={(checked) =>
                  handleInputChange("analyticsTracking", checked)
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end sticky bottom-0 py-4 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <Button 
          onClick={handleSave} 
          className="w-full sm:w-auto h-11 md:h-10"
          disabled={saveMutation.isPending || !hasChanges}
        >
          <SaveIcon className="h-4 w-4 mr-2" />
          {saveMutation.isPending ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  );
}
