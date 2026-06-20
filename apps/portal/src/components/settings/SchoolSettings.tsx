import { useEffect, useState } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { SchoolCommunicationSettingsCard } from "./SchoolCommunicationSettingsCard";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { updateSchool } from "@/lib/api/settings";
import { useSchoolProfile } from "@/hooks/useAdmin";
import { Box } from "@mui/material";

export function SchoolSettings() {
  const { profile } = useAuth();
  const { data: schoolProfile, isLoading: isLoadingSchool } = useSchoolProfile(
    profile?.school_id || undefined,
  );
  const [settings, setSettings] = useState({
    // School Information — hydrated from the real organization (never seeded with
    // placeholder values that would overwrite the tenant's profile on Save).
    schoolName: "",
    schoolType: "",
    address: "",
    phone: "",
    email: "",
    website: "",

    // Academic Settings
    academicYear: "2024/2025",
    termsPerYear: 3,
    schoolDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    
    // System Settings
    allowOnlinePayments: true,
    allowParentPortal: true,
    allowStudentSelfRegistration: false,
    requireEmailVerification: true,
    
    // Communication Settings
    enableSMS: true,
    enableEmail: true,
    enableWhatsApp: false,
    defaultLanguage: "English",
  });

  // Hydrate the editable School Information fields from the real organization so
  // Save never PATCHes stale placeholders over the tenant's actual profile.
  useEffect(() => {
    if (!schoolProfile) return;
    setSettings((prev) => ({
      ...prev,
      schoolName: schoolProfile.name || "",
      schoolType: schoolProfile.type || "",
      address: schoolProfile.address || "",
      phone: schoolProfile.phone || "",
      email: schoolProfile.email || "",
      website: schoolProfile.website || "",
    }));
  }, [schoolProfile]);

  const handleSave = async () => {
    if (!profile?.school_id) {
      toast.error("School information not found");
      return;
    }
    if (isLoadingSchool) {
      toast.error("School information is still loading");
      return;
    }

    try {
      // Build the PATCH body conditionally: blank optional strings are omitted so
      // the backend's validators never see "" — `email` is @IsEmail() and would
      // 400 on an empty string (an org without an email on file otherwise can
      // never save any setting from this page).
      const body: Record<string, unknown> = {
        name: settings.schoolName,
        type: settings.schoolType,
      };
      if (settings.address.trim()) body.address = settings.address.trim();
      if (settings.phone.trim()) body.phone = settings.phone.trim();
      if (settings.email.trim()) body.email = settings.email.trim();
      if (settings.website.trim()) body.website = settings.website.trim();
      await updateSchool(profile.school_id, body);

      toast.success("School settings saved successfully");
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save school settings:', error);
      });
      toast.error("Failed to save settings");
    }
  };

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      {/* School Information */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 }, fontSize: { md: '1.25rem' } }}>
            <BusinessIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            School Information
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: 'grid', gap: { sm: 1.5 }, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="schoolName" sx={{ fontSize: { md: '0.875rem' } }}>School Name</Label>
              <Input
                id="schoolName"
                value={settings.schoolName}
                onChange={(e) => setSettings({ ...settings, schoolName: e.target.value })}
                sx={{ minHeight: { md: '40px' } }}
              />
            </Box>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="schoolType" sx={{ fontSize: { md: '0.875rem' } }}>School Type</Label>
              <Input
                id="schoolType"
                value={settings.schoolType}
                onChange={(e) => setSettings({ ...settings, schoolType: e.target.value })}
                sx={{ minHeight: { md: '40px' } }}
              />
            </Box>
          </Box>
          
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
            <Label htmlFor="address" sx={{ fontSize: { md: '0.875rem' } }}>Address</Label>
            <Textarea
              id="address"
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              sx={{ minHeight: { sm: '72px' } }}
            />
          </Box>
          
          <Box sx={{ display: 'grid', gap: { sm: 1.5 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="phone" sx={{ fontSize: { md: '0.875rem' } }}>Phone</Label>
              <Input
                id="phone"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                sx={{ height: { md: 44 }, minHeight: { md: '40px' } }}
              />
            </Box>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="email" sx={{ fontSize: { md: '0.875rem' } }}>Email</Label>
              <Input
                id="email"
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                sx={{ height: { md: 44 }, minHeight: { md: '40px' } }}
              />
            </Box>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 }, gridColumn: { lg: 'span 1' } }}>
              <Label htmlFor="website" sx={{ fontSize: { md: '0.875rem' } }}>Website</Label>
              <Input
                id="website"
                value={settings.website}
                onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                sx={{ height: { md: 44 }, minHeight: { md: '40px' } }}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Academic Settings */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>Academic Settings</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: 'grid', gap: { sm: 1.5 }, gridTemplateColumns: { sm: 'repeat(2, 1fr)' } }}>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="academicYear" sx={{ fontSize: { md: '0.875rem' } }}>Current Academic Year</Label>
              <Input
                id="academicYear"
                value={settings.academicYear}
                onChange={(e) => setSettings({ ...settings, academicYear: e.target.value })}
                sx={{ minHeight: { md: '40px' } }}
              />
            </Box>
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.75 } }}>
              <Label htmlFor="termsPerYear" sx={{ fontSize: { md: '0.875rem' } }}>Terms per Year</Label>
              <Input
                id="termsPerYear"
                type="number"
                value={settings.termsPerYear}
                onChange={(e) => setSettings({ ...settings, termsPerYear: parseInt(e.target.value) })}
                sx={{ minHeight: { md: '40px' } }}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* System Settings */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>System Settings</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Allow Online Payments</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                  Enable M-Pesa and other online payment methods
                </Box>
              </Box>
              <Switch
                checked={settings.allowOnlinePayments}
                onCheckedChange={(checked) => setSettings({ ...settings, allowOnlinePayments: checked })}
                sx={{ mt: 0.5, touchAction: 'manipulation' }}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Enable Parent Portal</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                  Allow parents to access student information
                </Box>
              </Box>
              <Switch
                checked={settings.allowParentPortal}
                onCheckedChange={(checked) => setSettings({ ...settings, allowParentPortal: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Allow Student Self-Registration</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                  Let students register themselves
                </Box>
              </Box>
              <Switch
                checked={settings.allowStudentSelfRegistration}
                onCheckedChange={(checked) => setSettings({ ...settings, allowStudentSelfRegistration: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Require Email Verification</Label>
                <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                  Users must verify their email addresses
                </Box>
              </Box>
              <Switch
                checked={settings.requireEmailVerification}
                onCheckedChange={(checked) => setSettings({ ...settings, requireEmailVerification: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Communication Settings */}
      <SchoolCommunicationSettingsCard
        settings={settings}
        onToggle={(key, value) => setSettings({ ...settings, [key]: value })}
      />

      {/* Save Button */}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, py: { sm: 1.5 }, bgcolor: 'background.paper' }}>
        <Button onClick={handleSave} disabled={isLoadingSchool} sx={{ width: { sm: 'auto' }, height: { md: 40 }, minHeight: '52px', touchAction: 'manipulation' }}>
          <SaveIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, mr: 1 }} />
          {isLoadingSchool ? "Loading…" : "Save Settings"}
        </Button>
      </Box>
    </Box>
  );
}
