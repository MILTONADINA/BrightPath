import { useState, useCallback, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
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
import { toast } from "sonner";
import { updateUserProfile } from "@/lib/api/settings";
import {
  AFRICAN_CURRENCIES,
  AFRICAN_TIMEZONES,
  AFRICAN_LANGUAGES,
} from "@/lib/constants/countries";
import { prodConsole } from "@/lib/production-logger";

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

      await updateUserProfile({
        full_name: data.fullName.trim(),
        phone: data.phone.trim() || null,
      });
    },
    onSuccess: () => {
      toast.success("Settings saved successfully");
      setHasChanges(false);
    },
    onError: (error: Error) => {
      prodConsole.error("Failed to save user settings:", error);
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5, md: 3 } }}>
      {/* Profile Information */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 }, fontSize: { md: '1.25rem' } }}>
            <PersonIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'center', sm: 'flex-start' }, gap: { xs: 2, sm: 1.5 } }}>
            {/* TODO: bg-primary/10 alpha color - approximated */}
            <Box sx={{ height: { xs: 64, sm: 56, md: 80 }, width: { xs: 64, sm: 56, md: 80 }, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, bgcolor: 'primary.light', opacity: 0.8 }}>
              <PersonIcon sx={{ height: { md: 40 }, width: { md: 40 }, color: 'primary.main' }} />
            </Box>
            <Box sx={{ textAlign: { xs: 'center', sm: 'left' } }}>
              <Button
                variant="outline"
                size="sm"
                sx={{ height: { md: 40 }, minHeight: { sm: '40px' }, touchAction: 'manipulation' }}
                disabled
                aria-label="Change profile photo (coming soon)"
              >
                <CameraAltIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, mr: 1 }} />
                Change Photo
              </Button>
              <Box component="p" sx={{ fontSize: { xs: '0.75rem', sm: '0.625rem', md: '0.875rem' }, color: 'text.secondary', mt: 0.5 }}>
                Photo upload coming soon
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gap: { xs: 2, sm: 1.5 }, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1, sm: 0.75 } }}>
              <Label htmlFor="fullName" sx={{ fontSize: { md: '0.875rem' } }}>
                Full Name
              </Label>
              <Input
                id="fullName"
                value={settings.fullName}
                onChange={(e) => handleInputChange("fullName", e.target.value)}
                sx={{ minHeight: { md: '40px' } }}
                aria-invalid={!!formErrors.fullName}
                aria-describedby={formErrors.fullName ? "fullName-error" : undefined}
              />
              {formErrors.fullName && (
                <Box component="p" id="fullName-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {formErrors.fullName}
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1, sm: 0.75 } }}>
              <Label htmlFor="email" sx={{ fontSize: { md: '0.875rem' } }}>
                Email
              </Label>
              <Input
                id="email"
                type="email"
                value={profile?.email || ""}
                disabled
                sx={{ minHeight: { md: '40px' }, bgcolor: 'grey.100', cursor: 'not-allowed' }}
                aria-describedby="email-help"
              />
              <Box component="p" id="email-help" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Email cannot be changed here. Contact support if needed.
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gap: { xs: 2, sm: 1.5 }, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1, sm: 0.75 } }}>
              <Label htmlFor="phone" sx={{ fontSize: { md: '0.875rem' } }}>
                Phone
              </Label>
              <Input
                id="phone"
                value={settings.phone}
                onChange={(e) => handleInputChange("phone", e.target.value)}
                placeholder="+254 700 000 000"
                sx={{ minHeight: { md: '40px' } }}
                aria-invalid={!!formErrors.phone}
                aria-describedby={formErrors.phone ? "phone-error" : undefined}
              />
              {formErrors.phone && (
                <Box component="p" id="phone-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {formErrors.phone}
                </Box>
              )}
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>
            Preferences
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="language" sx={{ fontSize: { md: '1rem' } }}>
                Language
              </Label>
              <Select
                value={settings.language}
                onValueChange={(value) => handleInputChange("language", value)}
              >
                <SelectTrigger id="language" sx={{ height: { md: 44 } }}>
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  <ScrollArea sx={{ height: '200px' }}>
                    {AFRICAN_LANGUAGES.map((lang) => (
                      <SelectItem key={lang.code} value={lang.name}>
                        {lang.name}
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="timezone" sx={{ fontSize: { md: '1rem' } }}>
                Timezone
              </Label>
              <Select
                value={settings.timezone}
                onValueChange={(value) => handleInputChange("timezone", value)}
              >
                <SelectTrigger id="timezone" sx={{ height: { md: 44 } }}>
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  <ScrollArea sx={{ height: '300px' }}>
                    {AFRICAN_TIMEZONES.map((tz) => (
                      <SelectItem key={tz.value} value={tz.value}>
                        {tz.label}
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="dateFormat">Date Format</Label>
              <Select
                value={settings.dateFormat}
                onValueChange={(value) => handleInputChange("dateFormat", value)}
              >
                <SelectTrigger id="dateFormat">
                  <SelectValue placeholder="Select date format" />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                  <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                  <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                  <SelectItem value="DD-MM-YYYY">DD-MM-YYYY</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="currency" sx={{ fontSize: { md: '1rem' } }}>
                Currency
              </Label>
              <Select
                value={settings.currency}
                onValueChange={(value) => handleInputChange("currency", value)}
              >
                <SelectTrigger id="currency" sx={{ height: { md: 44 } }}>
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  <ScrollArea sx={{ height: '300px' }}>
                    {AFRICAN_CURRENCIES.map((currency) => (
                      <SelectItem key={currency.code} value={currency.code}>
                        {currency.code} - {currency.name}
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="emailNotifications">Email Notifications</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Receive notifications via email
                </Box>
              </Box>
              <Switch
                id="emailNotifications"
                checked={settings.emailNotifications}
                onCheckedChange={(checked) =>
                  handleInputChange("emailNotifications", checked)
                }
              />
            </Box>

            <Separator />

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="smsNotifications">SMS Notifications</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Receive notifications via SMS
                </Box>
              </Box>
              <Switch
                id="smsNotifications"
                checked={settings.smsNotifications}
                onCheckedChange={(checked) =>
                  handleInputChange("smsNotifications", checked)
                }
              />
            </Box>

            <Separator />

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="pushNotifications">Push Notifications</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Receive push notifications
                </Box>
              </Box>
              <Switch
                id="pushNotifications"
                checked={settings.pushNotifications}
                onCheckedChange={(checked) =>
                  handleInputChange("pushNotifications", checked)
                }
              />
            </Box>

            <Separator />

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="marketingEmails">Marketing Emails</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Receive marketing and promotional emails
                </Box>
              </Box>
              <Switch
                id="marketingEmails"
                checked={settings.marketingEmails}
                onCheckedChange={(checked) =>
                  handleInputChange("marketingEmails", checked)
                }
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Privacy Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Privacy Settings</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="profileVisibility">Profile Visibility</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Control who can see your profile
                </Box>
              </Box>
              <Select
                value={settings.profileVisibility}
                onValueChange={(value) =>
                  handleInputChange("profileVisibility", value)
                }
              >
                <SelectTrigger id="profileVisibility" sx={{ width: 160 }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                  <SelectItem value="public">Public</SelectItem>
                  <SelectItem value="school">School Only</SelectItem>
                  <SelectItem value="private">Private</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Separator />

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="dataSharing">Data Sharing</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Allow data sharing for research purposes
                </Box>
              </Box>
              <Switch
                id="dataSharing"
                checked={settings.dataSharing}
                onCheckedChange={(checked) =>
                  handleInputChange("dataSharing", checked)
                }
              />
            </Box>

            <Separator />

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label htmlFor="analyticsTracking">Analytics Tracking</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Help improve the platform with usage analytics
                </Box>
              </Box>
              <Switch
                id="analyticsTracking"
                checked={settings.analyticsTracking}
                onCheckedChange={(checked) =>
                  handleInputChange("analyticsTracking", checked)
                }
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Save Button */}
      {/* TODO: bg-background/95 backdrop-blur - complex Tailwind glass effect, use bgcolor approximation */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, py: 2, bgcolor: 'background.paper' }}>
        <Button 
          onClick={handleSave} 
          sx={{ width: { sm: 'auto' }, height: { md: 40 } }}
          disabled={saveMutation.isPending || !hasChanges}
        >
          <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
          {saveMutation.isPending ? "Saving..." : "Save Settings"}
        </Button>
      </Box>
    </Box>
  );
}
