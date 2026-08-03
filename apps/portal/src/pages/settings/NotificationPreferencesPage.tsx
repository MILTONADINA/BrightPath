/**
 * Notification Preferences Page
 * Manage user notification preferences
 */

import NotificationsIcon from "@mui/icons-material/Notifications";

import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useNotificationPreferences, useUpdateNotificationPreferences } from "@/hooks/useNotificationPreferences";

import Box from "@mui/material/Box";

interface NotificationPreferences { email: boolean; sms: boolean; whatsapp: boolean; push: boolean; categories: { grades: boolean; fees: boolean; attendance: boolean; announcements: boolean } }

const DEFAULT_PREFS: NotificationPreferences = {
  email: false,
  sms: false,
  whatsapp: false,
  push: false,
  categories: { grades: false, fees: false, attendance: false, announcements: false },
};

export default function NotificationPreferencesPage() {
  const {
    data: prefs,
    isLoading,
    error,
    refetch,
  } = useNotificationPreferences();
  const updatePrefs = useUpdateNotificationPreferences();
  const [localPrefs, setLocalPrefs] = useState<NotificationPreferences | null>(null);

  useEffect(() => {
    if (prefs) {
      // Merge with defaults so every channel + category is always present. The
      // API may return a partial object (or omit `categories` entirely), and the
      // render reads localPrefs.categories.grades directly — which crashed the
      // whole page with "Cannot read properties of undefined (reading 'grades')".
      const p = prefs as Partial<NotificationPreferences>;
      setLocalPrefs({
        email: p.email ?? DEFAULT_PREFS.email,
        sms: p.sms ?? DEFAULT_PREFS.sms,
        whatsapp: p.whatsapp ?? DEFAULT_PREFS.whatsapp,
        push: p.push ?? DEFAULT_PREFS.push,
        categories: { ...DEFAULT_PREFS.categories, ...(p.categories ?? {}) },
      });
    }
  }, [prefs]);

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Unable to load notification preferences"
        message="Your saved preferences were not changed. Retry before editing them."
        retry={() => void refetch()}
      />
    );
  }

  if (isLoading || !localPrefs) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const handleChannelChange = (channel: keyof Omit<NotificationPreferences, "categories">, value: boolean) => {
    setLocalPrefs({ ...localPrefs, [channel]: value });
  };

  const handleCategoryChange = (cat: keyof NotificationPreferences["categories"], value: boolean) => {
    setLocalPrefs({ ...localPrefs, categories: { ...localPrefs.categories, [cat]: value } });
  };

  const handleSave = () => {
    updatePrefs.mutate(localPrefs);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Notification Preferences" description="Manage how you receive notifications" />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Email</CardTitle>
            <EmailIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.email ? "text-green-600" : "text-gray-400"}`}>{localPrefs.email ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.sms ? "text-green-600" : "text-gray-400"}`}>{localPrefs.sms ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>WhatsApp</CardTitle>
            <WhatsAppIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.whatsapp ? "text-green-600" : "text-gray-400"}`}>{localPrefs.whatsapp ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Push</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.push ? "text-green-600" : "text-gray-400"}`}>{localPrefs.push ? "On" : "Off"}</div></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Channels</CardTitle><CardDescription>Enable or disable notification channels</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><EmailIcon sx={{ height: 16, width: 16 }} /> Email</Label><Switch checked={localPrefs.email} onCheckedChange={(v) => handleChannelChange("email", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><SmsIcon sx={{ height: 16, width: 16 }} /> SMS</Label><Switch checked={localPrefs.sms} onCheckedChange={(v) => handleChannelChange("sms", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><WhatsAppIcon sx={{ height: 16, width: 16 }} /> WhatsApp</Label><Switch checked={localPrefs.whatsapp} onCheckedChange={(v) => handleChannelChange("whatsapp", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><NotificationsIcon sx={{ height: 16, width: 16 }} /> Push Notifications</Label><Switch checked={localPrefs.push} onCheckedChange={(v) => handleChannelChange("push", v)} /></Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Categories</CardTitle><CardDescription>Choose what to be notified about</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Grades</Label><Switch checked={localPrefs.categories.grades} onCheckedChange={(v) => handleCategoryChange("grades", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Fees</Label><Switch checked={localPrefs.categories.fees} onCheckedChange={(v) => handleCategoryChange("fees", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Attendance</Label><Switch checked={localPrefs.categories.attendance} onCheckedChange={(v) => handleCategoryChange("attendance", v)} /></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Label>Announcements</Label><Switch checked={localPrefs.categories.announcements} onCheckedChange={(v) => handleCategoryChange("announcements", v)} /></Box>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={updatePrefs.isPending}>
        {updatePrefs.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : null}
        Save Preferences
      </Button>
    </Box>
  );
}
