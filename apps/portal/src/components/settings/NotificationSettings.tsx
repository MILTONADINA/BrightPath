import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import SaveIcon from "@mui/icons-material/Save";
import { Button } from "@/components/ui/button";
import {
  fetchNotificationPreferences,
  saveNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/api/notifications";
import { toBackendPreferences } from "@/lib/api/notifications-preferences";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";
import { NotificationChannelCard } from "./NotificationChannelCard";

/**
 * INV-TRUTH-005: this editor mirrors the user's PERSISTED preferences and
 * nothing else.
 *
 * It used to seed twenty channel x category toggles from a literal
 * (`smsAttendance: true, smsFees: true, ...`), never read the stored row at
 * all, and then derive the save payload from that seed — so a user who had
 * deliberately set `sms_enabled: false` saw the SMS switches rendered ON,
 * flipped one unrelated toggle, and had `sms_enabled: true` written back over
 * their opt-out. `notification-prefs.util.ts` gates real (billable) SMS
 * delivery on that column, so the placeholder resumed messages they had
 * refused.
 *
 * Two consequences beyond hydration:
 *  - The grid is gone. The store holds four CHANNEL flags and four CATEGORY
 *    flags, not a channel x category matrix; projecting the matrix back onto
 *    eight columns is lossy in both directions, and a lossy round-trip is how
 *    an untouched preference gets rewritten. The editor now has exactly one
 *    control per stored field.
 *  - "School Events" is gone with it: no `event_notifications` column exists,
 *    so that row could only ever have shown an invented value and saved
 *    nothing (INV-TRUTH-003).
 *
 * Until the read succeeds there is no known state to edit, so Save is refused
 * rather than writing whatever the component happens to be showing.
 */

const CHANNELS: ReadonlyArray<{
  key: keyof Pick<NotificationPreferences, "email" | "sms" | "whatsapp" | "push">;
  label: string;
  description: string;
}> = [
  { key: "email", label: "Email", description: "Send notifications to your email address" },
  { key: "sms", label: "SMS", description: "Send notifications as text messages (billable)" },
  { key: "whatsapp", label: "WhatsApp", description: "Send notifications over WhatsApp" },
  { key: "push", label: "Push", description: "Send notifications to your devices" },
];

const CATEGORIES: ReadonlyArray<{
  key: keyof NotificationPreferences["categories"];
  label: string;
  description: string;
}> = [
  { key: "grades", label: "Grade Updates", description: "Notify me when grades are posted" },
  { key: "attendance", label: "Attendance Alerts", description: "Notify me about attendance issues" },
  { key: "fees", label: "Fee Reminders", description: "Notify me about fee payments" },
  { key: "announcements", label: "Announcements", description: "Notify me about school announcements" },
];

export function NotificationSettings() {
  const { user, profile } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: fetchNotificationPreferences,
  });

  useEffect(() => {
    if (data) setPreferences(data);
  }, [data]);

  // No stored row has been read, so the switches below show nothing the user
  // authored. Saving now would CREATE their preferences, not update them.
  const preferencesUnread = preferences === null;

  const handleSave = async () => {
    if (!user || !profile) {
      toast.error("User not authenticated");
      return;
    }
    if (!preferences) {
      toast.error(
        "Your saved notification preferences could not be loaded, so nothing was saved. Reload and try again.",
      );
      return;
    }

    try {
      // Payload mirrors UpdateNotificationPreferencesDto EXACTLY. The backend
      // ValidationPipe runs forbidNonWhitelisted, so any extra/misnamed key
      // (e.g. the old grades_notifications or quiet_hours_*) is rejected with a
      // 400.
      await saveNotificationPreferences({ ...toBackendPreferences(preferences) });
      toast.success("Notification settings saved successfully");
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save notification settings:', error);
      });
      toast.error("Failed to save settings");
    }
  };

  const channelItems = CHANNELS.map(({ key, label, description }) => ({
    key,
    label,
    description,
    checked: preferences?.[key] ?? false,
    onChange: (checked: boolean) =>
      setPreferences((current) => (current ? { ...current, [key]: checked } : current)),
  }));

  const categoryItems = CATEGORIES.map(({ key, label, description }) => ({
    key,
    label,
    description,
    checked: preferences?.categories[key] ?? false,
    onChange: (checked: boolean) =>
      setPreferences((current) =>
        current ? { ...current, categories: { ...current.categories, [key]: checked } } : current,
      ),
  }));

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      {preferencesUnread && (
        <Box
          data-testid="notification-preferences-unread"
          sx={{ fontSize: '0.875rem', color: isError ? 'error.main' : 'text.secondary' }}
        >
          {isLoading
            ? "Loading your saved notification preferences…"
            : "Your saved notification preferences could not be loaded. The switches below are not your settings, and saving is disabled until the read succeeds."}
        </Box>
      )}

      <NotificationChannelCard
        title="Delivery Channels"
        icon={MailIcon}
        items={channelItems}
        responsive
      />

      <NotificationChannelCard
        title="What You're Notified About"
        icon={ChatIcon}
        items={categoryItems}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, py: { sm: 2 }, bgcolor: 'background.paper' }}>
        <Button
          onClick={handleSave}
          disabled={preferencesUnread}
          sx={{ touchAction: 'manipulation', width: { sm: 'auto' }, height: { md: 40 }, fontSize: { sm: '1rem' } }}
        >
          <SaveIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { sm: 1 } }} />
          Save Notification Settings
        </Button>
      </Box>
    </Box>
  );
}
