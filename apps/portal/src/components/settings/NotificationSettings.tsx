import { useState } from "react";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import SaveIcon from "@mui/icons-material/Save";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Button } from "@/components/ui/button";
import { saveNotificationPreferences } from "@/lib/api/notifications";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";
import { NotificationChannelCard } from "./NotificationChannelCard";

export function NotificationSettings() {
  const { user, profile } = useAuth();
  const [settings, setSettings] = useState({
    emailGrades: true,
    emailAttendance: true,
    emailFees: true,
    emailEvents: true,
    emailAnnouncements: true,
    smsGrades: false,
    smsAttendance: true,
    smsFees: true,
    smsEvents: false,
    smsAnnouncements: true,
    pushGrades: true,
    pushAttendance: true,
    pushFees: true,
    pushEvents: true,
    pushAnnouncements: true,
    whatsappGrades: false,
    whatsappAttendance: false,
    whatsappFees: true,
    whatsappEvents: false,
    whatsappAnnouncements: true,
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
      // Payload mirrors UpdateNotificationPreferencesDto EXACTLY. The backend
      // ValidationPipe runs forbidNonWhitelisted, so any extra/misnamed key
      // (e.g. the old grades_notifications or quiet_hours_*) is rejected with a
      // 400. Quiet-hours has no backing column yet, so it stays local-only.
      await saveNotificationPreferences({
        email_enabled: settings.emailGrades || settings.emailAttendance || settings.emailFees,
        sms_enabled: settings.smsGrades || settings.smsAttendance || settings.smsFees,
        push_enabled: settings.pushGrades || settings.pushAttendance || settings.pushFees,
        whatsapp_enabled: settings.whatsappGrades || settings.whatsappAttendance || settings.whatsappFees,
        attendance_notifications: settings.emailAttendance || settings.smsAttendance || settings.pushAttendance,
        grade_notifications: settings.emailGrades || settings.smsGrades || settings.pushGrades,
        fee_notifications: settings.emailFees || settings.smsFees || settings.pushFees,
        announcement_notifications: settings.emailAnnouncements || settings.smsAnnouncements || settings.pushAnnouncements,
      });

      toast.success("Notification settings saved successfully");
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save notification settings:', error);
      });
      toast.error("Failed to save settings");
    }
  };

  const notificationTypes = [
    { key: "Grades", label: "Grade Updates" },
    { key: "Attendance", label: "Attendance Alerts" },
    { key: "Fees", label: "Fee Reminders" },
    { key: "Events", label: "School Events" },
    { key: "Announcements", label: "Announcements" },
  ];

  const buildItems = (prefix: string, descPrefix: string) =>
    notificationTypes.map(({ key, label }) => ({
      key: `${prefix}${key}`,
      label,
      description: `Get ${descPrefix} ${key === "Grades" ? "when grades are posted" : key === "Attendance" ? "about attendance issues" : key === "Fees" ? "about fee payments" : key === "Events" ? "about upcoming events" : "about school announcements"}`,
      checked: settings[`${prefix}${key}` as keyof typeof settings] as boolean,
      onChange: (checked: boolean) => setSettings({ ...settings, [`${prefix}${key}`]: checked }),
    }));

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      <NotificationChannelCard
        title="Email Notifications"
        icon={MailIcon}
        items={buildItems("email", "notified")}
        responsive
      />

      <NotificationChannelCard
        title="SMS Notifications"
        icon={ChatIcon}
        items={buildItems("sms", "SMS")}
      />

      <NotificationChannelCard
        title="Push Notifications"
        icon={SmartphoneIcon}
        items={buildItems("push", "push notifications for")}
      />

      <NotificationChannelCard
        title="WhatsApp Notifications"
        icon={ChatIcon}
        items={buildItems("whatsapp", "WhatsApp messages for")}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, py: { sm: 2 }, bgcolor: 'background.paper' }}>
        <Button onClick={handleSave} sx={{ touchAction: 'manipulation', width: { sm: 'auto' }, height: { md: 40 }, fontSize: { sm: '1rem' } }}>
          <SaveIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { sm: 1 } }} />
          Save Notification Settings
        </Button>
      </Box>
    </Box>
  );
}
