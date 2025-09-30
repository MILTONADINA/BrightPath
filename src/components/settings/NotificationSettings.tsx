import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Bell, Mail, MessageSquare, Smartphone, Save } from "lucide-react";

export function NotificationSettings() {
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

  const handleSave = () => {
    // TODO: Implement save functionality
    console.log("Saving notification settings:", settings);
  };

  return (
    <div className="space-y-6">
      {/* Email Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Email Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Grade Updates</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified when grades are posted
                </p>
              </div>
              <Switch
                checked={settings.emailGrades}
                onCheckedChange={(checked) => setSettings({ ...settings, emailGrades: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Attendance Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified about attendance issues
                </p>
              </div>
              <Switch
                checked={settings.emailAttendance}
                onCheckedChange={(checked) => setSettings({ ...settings, emailAttendance: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Fee Reminders</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified about fee payments
                </p>
              </div>
              <Switch
                checked={settings.emailFees}
                onCheckedChange={(checked) => setSettings({ ...settings, emailFees: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>School Events</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified about upcoming events
                </p>
              </div>
              <Switch
                checked={settings.emailEvents}
                onCheckedChange={(checked) => setSettings({ ...settings, emailEvents: checked })}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Announcements</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified about school announcements
                </p>
              </div>
              <Switch
                checked={settings.emailAnnouncements}
                onCheckedChange={(checked) => setSettings({ ...settings, emailAnnouncements: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SMS Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            SMS Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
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
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Push Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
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
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            WhatsApp Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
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
      <div className="flex justify-end">
        <Button onClick={handleSave}>
          <Save className="h-4 w-4 mr-2" />
          Save Notification Settings
        </Button>
      </div>
    </div>
  );
}
