import { useState } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export function SchoolSettings() {
  const { profile } = useAuth();
  const [settings, setSettings] = useState({
    // School Information
    schoolName: "Green Valley Academy",
    schoolType: "Secondary",
    address: "123 School Road, Nairobi",
    phone: "+254712345678",
    email: "info@greenvalley.edu",
    website: "www.greenvalley.edu",
    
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

  const handleSave = async () => {
    if (!profile?.school_id) {
      toast.error("School information not found");
      return;
    }

    try {
      const { error } = await supabase
        .from('schools')
        .update({
          name: settings.schoolName,
          type: settings.schoolType,
          address: settings.address,
          phone: settings.phone,
          email: settings.email,
          website: settings.website,
        })
        .eq('id', profile.school_id);

      if (error) throw error;
      
      toast.success("School settings saved successfully");
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save school settings:', error);
      });
      toast.error("Failed to save settings");
    }
  };

  return (
    <div className="space-y-4 sm:space-y-3 md:space-y-6">
      {/* School Information */}
      <Card>
        <CardHeader className="p-4 sm:p-5 md:p-6">
          <CardTitle className="flex items-center gap-2 sm:gap-1.5 text-lg sm:text-base md:text-xl">
            <BusinessIcon className="h-4 w-4 sm:h-3 sm:w-3 md:h-5 md:w-5" />
            School Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-3 p-4 sm:p-5 md:p-6">
          <div className="grid gap-4 sm:gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="schoolName" className="text-sm sm:text-xs md:text-sm">School Name</Label>
              <Input
                id="schoolName"
                value={settings.schoolName}
                onChange={(e) => setSettings({ ...settings, schoolName: e.target.value })}
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="schoolType" className="text-sm sm:text-xs md:text-sm">School Type</Label>
              <Input
                id="schoolType"
                value={settings.schoolType}
                onChange={(e) => setSettings({ ...settings, schoolType: e.target.value })}
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
          </div>
          
          <div className="space-y-2 sm:space-y-1.5">
            <Label htmlFor="address" className="text-sm sm:text-xs md:text-sm">Address</Label>
            <Textarea
              id="address"
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="min-h-[80px] sm:min-h-[72px]"
            />
          </div>
          
          <div className="grid gap-4 sm:gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="phone" className="text-sm sm:text-xs md:text-sm">Phone</Label>
              <Input
                id="phone"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="h-10 sm:h-9 md:h-11 min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="email" className="text-sm sm:text-xs md:text-sm">Email</Label>
              <Input
                id="email"
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="h-10 sm:h-9 md:h-11 min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
            <div className="space-y-2 sm:space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label htmlFor="website" className="text-sm sm:text-xs md:text-sm">Website</Label>
              <Input
                id="website"
                value={settings.website}
                onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                className="h-10 sm:h-9 md:h-11 min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Academic Settings */}
      <Card>
        <CardHeader className="p-4 sm:p-5 md:p-6">
          <CardTitle className="text-lg sm:text-base md:text-xl">Academic Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-3 p-4 sm:p-5 md:p-6">
          <div className="grid gap-4 sm:gap-3 sm:grid-cols-2">
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="academicYear" className="text-sm sm:text-xs md:text-sm">Current Academic Year</Label>
              <Input
                id="academicYear"
                value={settings.academicYear}
                onChange={(e) => setSettings({ ...settings, academicYear: e.target.value })}
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
            <div className="space-y-2 sm:space-y-1.5">
              <Label htmlFor="termsPerYear" className="text-sm sm:text-xs md:text-sm">Terms per Year</Label>
              <Input
                id="termsPerYear"
                type="number"
                value={settings.termsPerYear}
                onChange={(e) => setSettings({ ...settings, termsPerYear: parseInt(e.target.value) })}
                className="min-h-[48px] sm:min-h-[44px] md:min-h-[40px]"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* System Settings */}
      <Card>
        <CardHeader className="p-4 sm:p-5 md:p-6">
          <CardTitle className="text-lg sm:text-base md:text-xl">System Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-3 p-4 sm:p-5 md:p-6">
          <div className="space-y-4 sm:space-y-3">
            <div className="flex items-start md:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm sm:text-xs md:text-base">Allow Online Payments</Label>
                <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground">
                  Enable M-Pesa and other online payment methods
                </p>
              </div>
              <Switch
                checked={settings.allowOnlinePayments}
                onCheckedChange={(checked) => setSettings({ ...settings, allowOnlinePayments: checked })}
                className="mt-1 touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start md:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm sm:text-xs md:text-base">Enable Parent Portal</Label>
                <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground">
                  Allow parents to access student information
                </p>
              </div>
              <Switch
                checked={settings.allowParentPortal}
                onCheckedChange={(checked) => setSettings({ ...settings, allowParentPortal: checked })}
                className="touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start md:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm sm:text-xs md:text-base">Allow Student Self-Registration</Label>
                <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground">
                  Let students register themselves
                </p>
              </div>
              <Switch
                checked={settings.allowStudentSelfRegistration}
                onCheckedChange={(checked) => setSettings({ ...settings, allowStudentSelfRegistration: checked })}
                className="touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start md:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm sm:text-xs md:text-base">Require Email Verification</Label>
                <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground">
                  Users must verify their email addresses
                </p>
              </div>
              <Switch
                checked={settings.requireEmailVerification}
                onCheckedChange={(checked) => setSettings({ ...settings, requireEmailVerification: checked })}
                className="touch-manipulation"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Communication Settings */}
      <Card>
        <CardHeader className="p-4 sm:p-5 md:p-6">
          <CardTitle className="text-lg sm:text-base md:text-xl">Communication Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-3 p-4 sm:p-5 md:p-6">
          <div className="space-y-4 sm:space-y-3">
            <div className="flex items-start md:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm sm:text-xs md:text-base">Enable SMS Notifications</Label>
                <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground">
                  Send SMS messages to parents and students
                </p>
              </div>
              <Switch
                checked={settings.enableSMS}
                onCheckedChange={(checked) => setSettings({ ...settings, enableSMS: checked })}
                className="touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start md:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm sm:text-xs md:text-base">Enable Email Notifications</Label>
                <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground">
                  Send email notifications
                </p>
              </div>
              <Switch
                checked={settings.enableEmail}
                onCheckedChange={(checked) => setSettings({ ...settings, enableEmail: checked })}
                className="touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start md:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm sm:text-xs md:text-base">Enable WhatsApp Notifications</Label>
                <p className="text-xs sm:text-[10px] md:text-sm text-muted-foreground">
                  Send WhatsApp messages
                </p>
              </div>
              <Switch
                checked={settings.enableWhatsApp}
                onCheckedChange={(checked) => setSettings({ ...settings, enableWhatsApp: checked })}
                className="touch-manipulation"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end sticky bottom-0 py-4 sm:py-3 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <Button onClick={handleSave} className="w-full sm:w-auto h-11 sm:h-10 md:h-10 min-h-[52px] sm:min-h-[44px] touch-manipulation">
          <SaveIcon className="h-4 w-4 sm:h-3 sm:w-3 mr-2" />
          Save Settings
        </Button>
      </div>
    </div>
  );
}
