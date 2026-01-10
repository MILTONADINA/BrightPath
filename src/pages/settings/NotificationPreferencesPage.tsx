/**
 * Notification Preferences Page
 * Manage user notification preferences
 */

import NotificationsIcon from "@mui/icons-material/Notifications";
import { ErrorState } from "@/components/shared/ErrorState";
import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useNotificationPreferences, useUpdateNotificationPreferences } from "@/hooks/useNotificationPreferences";
import { useTranslation } from "react-i18next";

interface NotificationPreferences { email: boolean; sms: boolean; whatsapp: boolean; push: boolean; categories: { grades: boolean; fees: boolean; attendance: boolean; announcements: boolean } }

export default function NotificationPreferencesPage() {
  const { t } = useTranslation('pages');
  const { data: prefs, isLoading, error: prefsError } = useNotificationPreferences();
  const updatePrefs = useUpdateNotificationPreferences();
  const [localPrefs, setLocalPrefs] = useState<NotificationPreferences | null>(null);

  useEffect(() => {
    if (prefs) setLocalPrefs(prefs as NotificationPreferences);
  }, [prefs]);

  if (isLoading || !localPrefs) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Notification Preferences" description="Manage how you receive notifications" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Email</CardTitle>
            <EmailIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.email ? "text-green-600" : "text-gray-400"}`}>{localPrefs.email ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS</CardTitle>
            <SmsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.sms ? "text-green-600" : "text-gray-400"}`}>{localPrefs.sms ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">WhatsApp</CardTitle>
            <WhatsAppIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.whatsapp ? "text-green-600" : "text-gray-400"}`}>{localPrefs.whatsapp ? "On" : "Off"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Push</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${localPrefs.push ? "text-green-600" : "text-gray-400"}`}>{localPrefs.push ? "On" : "Off"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Channels</CardTitle><CardDescription>Enable or disable notification channels</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between"><Label className="flex items-center gap-2"><EmailIcon className="h-4 w-4" /> Email</Label><Switch checked={localPrefs.email} onCheckedChange={(v) => handleChannelChange("email", v)} /></div>
          <div className="flex items-center justify-between"><Label className="flex items-center gap-2"><SmsIcon className="h-4 w-4" /> SMS</Label><Switch checked={localPrefs.sms} onCheckedChange={(v) => handleChannelChange("sms", v)} /></div>
          <div className="flex items-center justify-between"><Label className="flex items-center gap-2"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</Label><Switch checked={localPrefs.whatsapp} onCheckedChange={(v) => handleChannelChange("whatsapp", v)} /></div>
          <div className="flex items-center justify-between"><Label className="flex items-center gap-2"><NotificationsIcon className="h-4 w-4" /> Push Notifications</Label><Switch checked={localPrefs.push} onCheckedChange={(v) => handleChannelChange("push", v)} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Categories</CardTitle><CardDescription>Choose what to be notified about</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between"><Label>Grades</Label><Switch checked={localPrefs.categories.grades} onCheckedChange={(v) => handleCategoryChange("grades", v)} /></div>
          <div className="flex items-center justify-between"><Label>Fees</Label><Switch checked={localPrefs.categories.fees} onCheckedChange={(v) => handleCategoryChange("fees", v)} /></div>
          <div className="flex items-center justify-between"><Label>Attendance</Label><Switch checked={localPrefs.categories.attendance} onCheckedChange={(v) => handleCategoryChange("attendance", v)} /></div>
          <div className="flex items-center justify-between"><Label>Announcements</Label><Switch checked={localPrefs.categories.announcements} onCheckedChange={(v) => handleCategoryChange("announcements", v)} /></div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={updatePrefs.isPending}>
        {updatePrefs.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
        Save Preferences
      </Button>
    </div>
  );
}
