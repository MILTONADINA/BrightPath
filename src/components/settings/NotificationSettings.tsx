import { useState } from "react";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import SaveIcon from "@mui/icons-material/Save";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export function NotificationSettings() {
  const { user, profile } = useAuth();
  const [settings, setSettings] = useState({
    // Email Notifications
    emailGrades: true,
    emailAttendance: true,
    emailFees: true,
    emailEvents: true,
    emailAnnouncements: true,
    
    // SMS Notifications
    smsGrades: false,
    smsAttendance: true,
    smsFees: true,
    smsEvents: false,
    smsAnnouncements: true,
    
    // Push Notifications
    pushGrades: true,
    pushAttendance: true,
    pushFees: true,
    pushEvents: true,
    pushAnnouncements: true,
    
    // WhatsApp Notifications
    whatsappGrades: false,
    whatsappAttendance: false,
    whatsappFees: true,
    whatsappEvents: false,
    whatsappAnnouncements: true,
    
    // Frequency Settings
    notificationFrequency: "immediate",
    quietHours: false,
    quietStart: "22:00",
    quietEnd: "07:00",
  });

  const handleSave = async () => {
    if (!user || !profile) {
      toast.error("User not authenticated");
      return;
    }

    try {
      const { error } = await supabase
        .from('notification_preferences')
        .upsert({
          user_id: user.id,
          tenant_id: profile.tenant_id,
          email_enabled: settings.emailGrades || settings.emailAttendance || settings.emailFees,
          sms_enabled: settings.smsGrades || settings.smsAttendance || settings.smsFees,
          push_enabled: settings.pushGrades || settings.pushAttendance || settings.pushFees,
          whatsapp_enabled: settings.whatsappGrades || settings.whatsappAttendance || settings.whatsappFees,
          attendance_notifications: settings.emailAttendance || settings.smsAttendance || settings.pushAttendance,
          grades_notifications: settings.emailGrades || settings.smsGrades || settings.pushGrades,
          fee_notifications: settings.emailFees || settings.smsFees || settings.pushFees,
          announcement_notifications: settings.emailAnnouncements || settings.smsAnnouncements || settings.pushAnnouncements,
          quiet_hours_enabled: settings.quietHours,
          quiet_hours_start: settings.quietStart,
          quiet_hours_end: settings.quietEnd,
        });

      if (error) throw error;
      
      toast.success("Notification settings saved successfully");
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save notification settings:', error);
      });
      toast.error("Failed to save settings");
    }
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Email Notifications */}
      <Card>
        <CardHeader className="p-5 sm:p-4 md:p-6">
          <CardTitle className="flex items-center gap-3 sm:gap-2 text-xl sm:text-lg md:text-xl">
            <MailIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-5 md:w-5" />
            Email Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 sm:space-y-4 p-5 sm:p-4 md:p-6">
          <div className="space-y-5 sm:space-y-4">
            <div className="flex items-start sm:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-1 sm:space-y-0.5 flex-1">
                <Label className="text-base sm:text-sm md:text-base">Grade Updates</Label>
                <p className="text-sm sm:text-xs md:text-sm text-muted-foreground">
                  Get notified when grades are posted
                </p>
              </div>
              <Switch
                checked={settings.emailGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, emailGrades: checked })}
                className="mt-1 touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start sm:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-1 sm:space-y-0.5 flex-1">
                <Label className="text-base sm:text-sm md:text-base">Attendance Alerts</Label>
                <p className="text-sm sm:text-xs md:text-sm text-muted-foreground">
                  Get notified about attendance issues
                </p>
              </div>
              <Switch
                checked={settings.emailAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, emailAttendance: checked })}
                className="touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start sm:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-1 sm:space-y-0.5 flex-1">
                <Label className="text-base sm:text-sm md:text-base">Fee Reminders</Label>
                <p className="text-sm sm:text-xs md:text-sm text-muted-foreground">
                  Get notified about fee payments
                </p>
              </div>
              <Switch
                checked={settings.emailFees}
                onCheckedChange={(checked) => setSettings({ ...settings, emailFees: checked })}
                className="touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start sm:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-1 sm:space-y-0.5 flex-1">
                <Label className="text-base sm:text-sm md:text-base">School Events</Label>
                <p className="text-sm sm:text-xs md:text-sm text-muted-foreground">
                  Get notified about upcoming events
                </p>
              </div>
              <Switch
                checked={settings.emailEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, emailEvents: checked })}
                className="touch-manipulation"
              />
            </div>
            
            <Separator />
            
            <div className="flex items-start sm:items-center justify-between gap-4 sm:gap-3">
              <div className="space-y-1 sm:space-y-0.5 flex-1">
                <Label className="text-base sm:text-sm md:text-base">Announcements</Label>
                <p className="text-sm sm:text-xs md:text-sm text-muted-foreground">
                  Get notified about school announcements
                </p>
              </div>
              <Switch
                checked={settings.emailAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, emailAnnouncements: checked })}
                className="touch-manipulation"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SMS Notifications */}
      <Card>
        <CardHeader className="p-5 sm:p-4 md:p-6">
          <CardTitle className="flex items-center gap-3 sm:gap-2 text-xl sm:text-lg md:text-xl">
            <ChatIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-5 md:w-5" />
            SMS Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 sm:space-y-4 p-5 sm:p-4 md:p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Grade Updates</Label>
                <p className="text-sm text-muted-foreground">
                  Get SMS when grades are posted
                </p>
              </div>
              <Switch
                checked={settings.smsGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, smsGrades: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Attendance Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get SMS about attendance issues
                </p>
              </div>
              <Switch
                checked={settings.smsAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, smsAttendance: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Fee Reminders</Label>
                <p className="text-sm text-muted-foreground">
                  Get SMS about fee payments
                </p>
              </div>
              <Switch
                checked={settings.smsFees}
                onCheckedChange={(checked) => setSettings({ ...settings, smsFees: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>School Events</Label>
                <p className="text-sm text-muted-foreground">
                  Get SMS about upcoming events
                </p>
              </div>
              <Switch
                checked={settings.smsEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, smsEvents: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Announcements</Label>
                <p className="text-sm text-muted-foreground">
                  Get SMS about school announcements
                </p>
              </div>
              <Switch
                checked={settings.smsAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, smsAnnouncements: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Push Notifications */}
      <Card>
        <CardHeader className="p-5 sm:p-4 md:p-6">
          <CardTitle className="flex items-center gap-3 sm:gap-2 text-xl sm:text-lg md:text-xl">
            <SmartphoneIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-5 md:w-5" />
            Push Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 sm:space-y-4 p-5 sm:p-4 md:p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Grade Updates</Label>
                <p className="text-sm text-muted-foreground">
                  Get push notifications for grades
                </p>
              </div>
              <Switch
                checked={settings.pushGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, pushGrades: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Attendance Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get push notifications for attendance
                </p>
              </div>
              <Switch
                checked={settings.pushAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, pushAttendance: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Fee Reminders</Label>
                <p className="text-sm text-muted-foreground">
                  Get push notifications for fees
                </p>
              </div>
              <Switch
                checked={settings.pushFees}
                onCheckedChange={(checked) => setSettings({ ...settings, pushFees: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>School Events</Label>
                <p className="text-sm text-muted-foreground">
                  Get push notifications for events
                </p>
              </div>
              <Switch
                checked={settings.pushEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, pushEvents: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Announcements</Label>
                <p className="text-sm text-muted-foreground">
                  Get push notifications for announcements
                </p>
              </div>
              <Switch
                checked={settings.pushAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, pushAnnouncements: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* WhatsApp Notifications */}
      <Card>
        <CardHeader className="p-5 sm:p-4 md:p-6">
          <CardTitle className="flex items-center gap-3 sm:gap-2 text-xl sm:text-lg md:text-xl">
            <ChatIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-5 md:w-5" />
            WhatsApp Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 sm:space-y-4 p-5 sm:p-4 md:p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Grade Updates</Label>
                <p className="text-sm text-muted-foreground">
                  Get WhatsApp messages for grades
                </p>
              </div>
              <Switch
                checked={settings.whatsappGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappGrades: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Attendance Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get WhatsApp messages for attendance
                </p>
              </div>
              <Switch
                checked={settings.whatsappAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappAttendance: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Fee Reminders</Label>
                <p className="text-sm text-muted-foreground">
                  Get WhatsApp messages for fees
                </p>
              </div>
              <Switch
                checked={settings.whatsappFees}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappFees: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>School Events</Label>
                <p className="text-sm text-muted-foreground">
                  Get WhatsApp messages for events
                </p>
              </div>
              <Switch
                checked={settings.whatsappEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappEvents: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Announcements</Label>
                <p className="text-sm text-muted-foreground">
                  Get WhatsApp messages for announcements
                </p>
              </div>
              <Switch
                checked={settings.whatsappAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappAnnouncements: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end sticky bottom-0 py-5 sm:py-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <Button onClick={handleSave} className="w-full sm:w-auto h-14 sm:h-11 md:h-10 touch-manipulation text-lg sm:text-base">
          <SaveIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 mr-3 sm:mr-2" />
          Save Notification Settings
        </Button>
      </div>
    </div>
  );
}
