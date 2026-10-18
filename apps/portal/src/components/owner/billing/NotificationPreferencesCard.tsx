import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SaveIcon from "@mui/icons-material/Save";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Box, CircularProgress } from "@mui/material";
import {
  fetchBillingNotificationPreferences,
  saveBillingNotificationPreferences,
  type BillingNotificationPreferences,
} from "@/lib/api/billing-notification-preferences";

const DEFAULTS: BillingNotificationPreferences = {
  email: true,
  sms: false,
  inApp: true,
  feeNotifications: true,
};

export function NotificationPreferencesCard() {
  const [preferences, setPreferences] = useState<BillingNotificationPreferences>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    fetchBillingNotificationPreferences()
      .then((prefs) => {
        if (active) setPreferences(prefs);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Notification preferences could not be loaded");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveBillingNotificationPreferences(preferences);
      toast.success("Notification preferences saved");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      toast.error(`Failed to save notification preferences: ${message}`);
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: keyof BillingNotificationPreferences) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const channels: { key: keyof BillingNotificationPreferences; label: string; icon: React.ReactNode }[] = [
    { key: "email", label: "Email", icon: <MailIcon sx={{ height: 18, width: 18 }} /> },
    { key: "sms", label: "SMS", icon: <ChatIcon sx={{ height: 18, width: 18 }} /> },
    { key: "inApp", label: "In-App", icon: <NotificationsIcon sx={{ height: 18, width: 18 }} /> },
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
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={24} />
          </Box>
        ) : loadError ? (
          <Box role="alert" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box>Notification preferences could not be loaded. Saved settings have not been replaced by defaults.</Box>
            <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>{loadError}</Box>
            <Button variant="outline" onClick={() => setReloadToken((token) => token + 1)}>Retry</Button>
            <Button disabled>Save Preferences</Button>
          </Box>
        ) : (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, pb: 2, borderBottom: 1, borderColor: 'divider' }}>
              <ReceiptIcon sx={{ height: 18, width: 18, color: 'text.secondary' }} />
              <Box sx={{ flexGrow: 1 }}>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Billing &amp; Payment Alerts</Label>
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Invoices, payments, failures, overdue reminders
                </Box>
              </Box>
              <Switch
                checked={preferences.feeNotifications}
                onCheckedChange={() => toggle("feeNotifications")}
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Delivery Channels</Box>
              {channels.map((channel) => (
                <Box key={channel.key} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  {channel.icon}
                  <Label sx={{ flexGrow: 1, fontSize: '0.875rem' }}>{channel.label}</Label>
                  <Switch
                    checked={preferences[channel.key]}
                    onCheckedChange={() => toggle(channel.key)}
                  />
                </Box>
              ))}
            </Box>

            <Box sx={{ pt: 2 }}>
              <Button onClick={() => { void handleSave(); /* handleSave catches its own errors */ }} disabled={saving || !!loadError} sx={{ width: '100%' }}>
                {saving ? (
                  <CircularProgress size={16} sx={{ mr: 1, color: 'inherit' }} />
                ) : (
                  <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
                )}
                {saving ? "Saving..." : "Save Preferences"}
              </Button>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
