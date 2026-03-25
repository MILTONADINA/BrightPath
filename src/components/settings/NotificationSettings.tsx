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
import { saveNotificationPreferences } from "@/lib/api/notifications";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";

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
      await saveNotificationPreferences({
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
      
      toast.success("Notification settings saved successfully");
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save notification settings:', error);
      });
      toast.error("Failed to save settings");
    }
  };

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      {/* Email Notifications */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.25rem' } }}>
            <MailIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Email Notifications
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { md: 3 } }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.25 }, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Grade Updates</Label>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>
                  Get notified when grades are posted
                </Box>
              </Box>
              <Switch
                checked={settings.emailGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, emailGrades: checked })}
                sx={{ mt: 0.5, touchAction: 'manipulation' }}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.25 }, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Attendance Alerts</Label>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>
                  Get notified about attendance issues
                </Box>
              </Box>
              <Switch
                checked={settings.emailAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, emailAttendance: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.25 }, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Fee Reminders</Label>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>
                  Get notified about fee payments
                </Box>
              </Box>
              <Switch
                checked={settings.emailFees}
                onCheckedChange={(checked) => setSettings({ ...settings, emailFees: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.25 }, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>School Events</Label>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>
                  Get notified about upcoming events
                </Box>
              </Box>
              <Switch
                checked={settings.emailEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, emailEvents: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 0.25 }, flex: 1 }}>
                <Label sx={{ fontSize: { md: '1rem' } }}>Announcements</Label>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>
                  Get notified about school announcements
                </Box>
              </Box>
              <Switch
                checked={settings.emailAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, emailAnnouncements: checked })}
                sx={{ touchAction: 'manipulation' }}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* SMS Notifications */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.25rem' } }}>
            <ChatIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            SMS Notifications
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Grade Updates</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get SMS when grades are posted
                </Box>
              </Box>
              <Switch
                checked={settings.smsGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, smsGrades: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Attendance Alerts</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get SMS about attendance issues
                </Box>
              </Box>
              <Switch
                checked={settings.smsAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, smsAttendance: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Fee Reminders</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get SMS about fee payments
                </Box>
              </Box>
              <Switch
                checked={settings.smsFees}
                onCheckedChange={(checked) => setSettings({ ...settings, smsFees: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>School Events</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get SMS about upcoming events
                </Box>
              </Box>
              <Switch
                checked={settings.smsEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, smsEvents: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Announcements</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get SMS about school announcements
                </Box>
              </Box>
              <Switch
                checked={settings.smsAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, smsAnnouncements: checked })}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Push Notifications */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.25rem' } }}>
            <SmartphoneIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            Push Notifications
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Grade Updates</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get push notifications for grades
                </Box>
              </Box>
              <Switch
                checked={settings.pushGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, pushGrades: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Attendance Alerts</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get push notifications for attendance
                </Box>
              </Box>
              <Switch
                checked={settings.pushAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, pushAttendance: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Fee Reminders</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get push notifications for fees
                </Box>
              </Box>
              <Switch
                checked={settings.pushFees}
                onCheckedChange={(checked) => setSettings({ ...settings, pushFees: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>School Events</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get push notifications for events
                </Box>
              </Box>
              <Switch
                checked={settings.pushEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, pushEvents: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Announcements</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get push notifications for announcements
                </Box>
              </Box>
              <Switch
                checked={settings.pushAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, pushAnnouncements: checked })}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* WhatsApp Notifications */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.25rem' } }}>
            <ChatIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
            WhatsApp Notifications
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Grade Updates</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get WhatsApp messages for grades
                </Box>
              </Box>
              <Switch
                checked={settings.whatsappGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappGrades: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Attendance Alerts</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get WhatsApp messages for attendance
                </Box>
              </Box>
              <Switch
                checked={settings.whatsappAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappAttendance: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Fee Reminders</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get WhatsApp messages for fees
                </Box>
              </Box>
              <Switch
                checked={settings.whatsappFees}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappFees: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>School Events</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get WhatsApp messages for events
                </Box>
              </Box>
              <Switch
                checked={settings.whatsappEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappEvents: checked })}
              />
            </Box>
            
            <Separator />
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Announcements</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get WhatsApp messages for announcements
                </Box>
              </Box>
              <Switch
                checked={settings.whatsappAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, whatsappAnnouncements: checked })}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Save Button */}
      {/* TODO: bg-background/95 backdrop-blur - complex Tailwind glass effect, use bgcolor approximation */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, py: { sm: 2 }, bgcolor: 'background.paper' }}>
        <Button onClick={handleSave} sx={{ touchAction: 'manipulation', width: { sm: 'auto' }, height: { md: 40 }, fontSize: { sm: '1rem' } }}>
          <SaveIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { sm: 1 } }} />
          Save Notification Settings
        </Button>
      </Box>
    </Box>
  );
}
