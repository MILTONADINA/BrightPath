import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Building2, MapPin, Phone, Mail, Globe, Save } from "lucide-react";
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
    <div className="space-y-4 md:space-y-6">
      {/* School Information */}
      <Card>
        <CardHeader className="p-4 md:p-6">
          <CardTitle className="flex items-center gap-2 text-lg md:text-xl">
            <Building2 className="h-4 w-4 md:h-5 md:w-5" />
            School Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 md:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="schoolName">School Name</Label>
              <Input
                id="schoolName"
                value={settings.schoolName}
                onChange={(e) => setSettings({ ...settings, schoolName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="schoolType">School Type</Label>
              <Input
                id="schoolType"
                value={settings.schoolType}
                onChange={(e) => setSettings({ ...settings, schoolType: e.target.value })}
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Textarea
              id="address"
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            />
          </div>
          
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-sm md:text-base">Phone</Label>
              <Input
                id="phone"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="h-10 md:h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm md:text-base">Email</Label>
              <Input
                id="email"
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="h-10 md:h-11"
              />
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-1">
              <Label htmlFor="website" className="text-sm md:text-base">Website</Label>
              <Input
                id="website"
                value={settings.website}
                onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                className="h-10 md:h-11"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Academic Settings */}
      <Card>
        <CardHeader className="p-4 md:p-6">
          <CardTitle className="text-lg md:text-xl">Academic Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 md:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="academicYear">Current Academic Year</Label>
              <Input
                id="academicYear"
                value={settings.academicYear}
                onChange={(e) => setSettings({ ...settings, academicYear: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="termsPerYear">Terms per Year</Label>
              <Input
                id="termsPerYear"
                type="number"
                value={settings.termsPerYear}
                onChange={(e) => setSettings({ ...settings, termsPerYear: parseInt(e.target.value) })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* System Settings */}
      <Card>
        <CardHeader className="p-4 md:p-6">
          <CardTitle className="text-lg md:text-xl">System Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 md:p-6">
          <div className="space-y-4">
            <div className="flex items-start md:items-center justify-between gap-4">
              <div className="space-y-0.5 flex-1">
                <Label className="text-sm md:text-base">Allow Online Payments</Label>
                <p className="text-xs md:text-sm text-muted-foreground">
                  Enable M-Pesa and other online payment methods
                </p>
              </div>
              <Switch
                checked={settings.allowOnlinePayments}
                onCheckedChange={(checked) => setSettings({ ...settings, allowOnlinePayments: checked })}
                className="mt-1"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable Parent Portal</Label>
                <p className="text-sm text-muted-foreground">
                  Allow parents to access student information
                </p>
              </div>
              <Switch
                checked={settings.allowParentPortal}
                onCheckedChange={(checked) => setSettings({ ...settings, allowParentPortal: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Allow Student Self-Registration</Label>
                <p className="text-sm text-muted-foreground">
                  Let students register themselves
                </p>
              </div>
              <Switch
                checked={settings.allowStudentSelfRegistration}
                onCheckedChange={(checked) => setSettings({ ...settings, allowStudentSelfRegistration: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Require Email Verification</Label>
                <p className="text-sm text-muted-foreground">
                  Users must verify their email addresses
                </p>
              </div>
              <Switch
                checked={settings.requireEmailVerification}
                onCheckedChange={(checked) => setSettings({ ...settings, requireEmailVerification: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Communication Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Communication Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable SMS Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Send SMS messages to parents and students
                </p>
              </div>
              <Switch
                checked={settings.enableSMS}
                onCheckedChange={(checked) => setSettings({ ...settings, enableSMS: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable Email Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Send email notifications
                </p>
              </div>
              <Switch
                checked={settings.enableEmail}
                onCheckedChange={(checked) => setSettings({ ...settings, enableEmail: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable WhatsApp Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Send WhatsApp messages
                </p>
              </div>
              <Switch
                checked={settings.enableWhatsApp}
                onCheckedChange={(checked) => setSettings({ ...settings, enableWhatsApp: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end sticky bottom-0 py-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <Button onClick={handleSave} className="w-full sm:w-auto h-11 md:h-10">
          <Save className="h-4 w-4 mr-2" />
          Save Settings
        </Button>
      </div>
    </div>
  );
}
