import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SaveIcon from "@mui/icons-material/Save";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";

export function NotificationPreferencesCard() {
  const [preferences, setPreferences] = useState({
    email: {
      invoiceGenerated: true,
      paymentReceived: true,
      paymentFailed: true,
      invoiceOverdue: true,
      reminderSent: false,
    },
    sms: {
      invoiceGenerated: false,
      paymentReceived: true,
      paymentFailed: true,
      invoiceOverdue: true,
      reminderSent: false,
    },
    inApp: {
      invoiceGenerated: true,
      paymentReceived: true,
      paymentFailed: true,
      invoiceOverdue: true,
      reminderSent: true,
    },
  });

  const handleSave = () => {
    toast.success("Notification preferences saved");
  };

  const togglePreference = (channel: keyof typeof preferences, event: string) => {
    setPreferences({
      ...preferences,
      [channel]: {
        ...preferences[channel],
        [event]: !preferences[channel][event as keyof typeof preferences.email],
      },
    });
  };

  const events = [
    { key: "invoiceGenerated", label: "Invoice Generated" },
    { key: "paymentReceived", label: "Payment Received" },
    { key: "paymentFailed", label: "Payment Failed" },
    { key: "invoiceOverdue", label: "Invoice Overdue" },
    { key: "reminderSent", label: "Reminder Sent" },
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Notification Preferences</CardTitle>
            <CardDescription>Configure how you receive billing notifications</CardDescription>
          </div>
          <NotificationsIcon className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid grid-cols-4 gap-4 pb-4 border-b">
          <div className="font-medium text-sm">Event</div>
          <div className="flex items-center gap-2 text-sm font-medium">
            <MailIcon className="h-4 w-4" />
            Email
          </div>
          <div className="flex items-center gap-2 text-sm font-medium">
            <ChatIcon className="h-4 w-4" />
            SMS
          </div>
          <div className="flex items-center gap-2 text-sm font-medium">
            <NotificationsIcon className="h-4 w-4" />
            In-App
          </div>
        </div>

        {events.map((event) => (
          <div key={event.key} className="grid grid-cols-4 gap-4 items-center">
            <Label className="text-sm">{event.label}</Label>
            <Switch
              checked={preferences.email[event.key as keyof typeof preferences.email]}
              onCheckedChange={() => togglePreference("email", event.key)}
            />
            <Switch
              checked={preferences.sms[event.key as keyof typeof preferences.sms]}
              onCheckedChange={() => togglePreference("sms", event.key)}
            />
            <Switch
              checked={preferences.inApp[event.key as keyof typeof preferences.inApp]}
              onCheckedChange={() => togglePreference("inApp", event.key)}
            />
          </div>
        ))}

        <div className="pt-4">
          <Button onClick={handleSave} className="w-full">
            <SaveIcon className="mr-2 h-4 w-4" />
            Save Preferences
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
