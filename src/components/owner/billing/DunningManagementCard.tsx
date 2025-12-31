import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PhoneIcon from "@mui/icons-material/Phone";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useState } from "react";
import { toast } from "sonner";

export function DunningManagementCard() {
  const [settings, setSettings] = useState({
    enabled: true,
    firstReminderDays: 7,
    secondReminderDays: 14,
    finalNoticeDays: 21,
    autoSuspendDays: 30,
    emailEnabled: true,
    smsEnabled: true,
    inAppEnabled: true,
  });

  const handleSave = () => {
    toast.success("Dunning settings saved");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dunning Management</CardTitle>
        <CardDescription>
          Configure automatic payment reminder schedules
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label>Enable Dunning</Label>
            <p className="text-sm text-muted-foreground">
              Automatically send payment reminders
            </p>
          </div>
          <Switch
            checked={settings.enabled}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, enabled: checked })
            }
          />
        </div>

        <Separator />

        <div className="space-y-4">
          <h4 className="text-sm font-medium">Reminder Schedule</h4>
          
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="first-reminder">
                <CalendarTodayIcon className="inline mr-2 h-4 w-4" />
                First Reminder (days after due)
              </Label>
              <Input
                id="first-reminder"
                type="number"
                value={settings.firstReminderDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    firstReminderDays: parseInt(e.target.value),
                  })
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="second-reminder">
                <CalendarTodayIcon className="inline mr-2 h-4 w-4" />
                Second Reminder (days after due)
              </Label>
              <Input
                id="second-reminder"
                type="number"
                value={settings.secondReminderDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    secondReminderDays: parseInt(e.target.value),
                  })
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="final-notice">
                <CalendarTodayIcon className="inline mr-2 h-4 w-4" />
                Final Notice (days after due)
              </Label>
              <Input
                id="final-notice"
                type="number"
                value={settings.finalNoticeDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    finalNoticeDays: parseInt(e.target.value),
                  })
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="auto-suspend">
                <CalendarTodayIcon className="inline mr-2 h-4 w-4" />
                Auto-Suspend (days after due)
              </Label>
              <Input
                id="auto-suspend"
                type="number"
                value={settings.autoSuspendDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    autoSuspendDays: parseInt(e.target.value),
                  })
                }
              />
            </div>
          </div>
        </div>

        <Separator />

        <div className="space-y-4">
          <h4 className="text-sm font-medium">Notification Channels</h4>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MailIcon className="h-4 w-4" />
              <Label>Email Reminders</Label>
            </div>
            <Switch
              checked={settings.emailEnabled}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, emailEnabled: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PhoneIcon className="h-4 w-4" />
              <Label>SMS Reminders</Label>
            </div>
            <Switch
              checked={settings.smsEnabled}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, smsEnabled: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <NotificationsIcon className="h-4 w-4" />
              <Label>In-App Notifications</Label>
            </div>
            <Switch
              checked={settings.inAppEnabled}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, inAppEnabled: checked })
              }
            />
          </div>
        </div>

        <Button onClick={handleSave} className="w-full">
          Save Dunning Settings
        </Button>
      </CardContent>
    </Card>
  );
}
