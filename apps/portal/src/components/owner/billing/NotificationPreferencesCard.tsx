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
import { Box } from "@mui/material";

export function NotificationPreferencesCard() {
  const [preferences, setPreferences] = useState({
    email: { invoiceGenerated: true, paymentReceived: true, paymentFailed: true, invoiceOverdue: true, reminderSent: false },
    sms: { invoiceGenerated: false, paymentReceived: true, paymentFailed: true, invoiceOverdue: true, reminderSent: false },
    inApp: { invoiceGenerated: true, paymentReceived: true, paymentFailed: true, invoiceOverdue: true, reminderSent: true },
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Notification Preferences</CardTitle>
            <CardDescription>Configure how you receive billing notifications</CardDescription>
          </Box>
          <NotificationsIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, pb: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Box sx={{ fontWeight: 500, fontSize: '0.875rem' }}>Event</Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
            <MailIcon sx={{ height: 16, width: 16 }} />
            Email
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
            <ChatIcon sx={{ height: 16, width: 16 }} />
            SMS
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', fontWeight: 500 }}>
            <NotificationsIcon sx={{ height: 16, width: 16 }} />
            In-App
          </Box>
        </Box>

        {events.map((event) => (
          <Box key={event.key} sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, alignItems: 'center' }}>
            <Label sx={{ fontSize: '0.875rem' }}>{event.label}</Label>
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
          </Box>
        ))}

        <Box sx={{ pt: 2 }}>
          <Button onClick={handleSave} sx={{ width: '100%' }}>
            <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Save Preferences
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
