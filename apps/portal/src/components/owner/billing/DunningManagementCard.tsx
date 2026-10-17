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
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Box, CircularProgress } from "@mui/material";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchDunningSettings,
  saveDunningSettings,
  type DunningSettings,
} from "@/lib/api/tenant";

const DEFAULT_DUNNING: DunningSettings = {
  enabled: true,
  firstReminderDays: 7,
  secondReminderDays: 14,
  finalNoticeDays: 21,
  autoSuspendDays: 30,
  emailEnabled: true,
  smsEnabled: true,
  inAppEnabled: true,
};

export function DunningManagementCard() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<DunningSettings>(DEFAULT_DUNNING);

  const { data: loaded, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dunning-settings", profile?.tenant_id],
    queryFn: fetchDunningSettings,
    enabled: !!profile?.tenant_id,
  });

  useEffect(() => {
    if (loaded) {
      setSettings(loaded);
    }
  }, [loaded]);

  // The backend DTO enforces @Min(1) @Max(365) on every day field, so a 0 or
  // blank value must never reach it. Clamp on save (not in onChange — that
  // would snap a cleared field back to 1 mid-edit and block retyping).
  const clampDays = (value: number): number =>
    Math.min(365, Math.max(1, Number(value) || 1));

  const save = useMutation({
    mutationFn: () =>
      saveDunningSettings({
        ...settings,
        firstReminderDays: clampDays(settings.firstReminderDays),
        secondReminderDays: clampDays(settings.secondReminderDays),
        finalNoticeDays: clampDays(settings.finalNoticeDays),
        autoSuspendDays: clampDays(settings.autoSuspendDays),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dunning-settings"] });
      toast.success("Dunning settings saved");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to save dunning settings");
    },
  });

  const handleSave = () => {
    save.mutate();
  };

  if (isLoading) {
    return (
      <Card><CardHeader><CardTitle>Dunning Management</CardTitle></CardHeader>
        <CardContent><CircularProgress size={24} aria-label="Loading dunning settings" /></CardContent>
      </Card>
    );
  }

  if (isError || !loaded) {
    return (
      <Card>
        <CardHeader><CardTitle>Dunning Management</CardTitle></CardHeader>
        <CardContent role="alert" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box>Could not load this organisation's dunning schedule. Saved settings have not been replaced by defaults.</Box>
          {error instanceof Error && <Box sx={{ color: "text.secondary" }}>{error.message}</Box>}
          <Button variant="outline" onClick={() => { void refetch(); }}>Retry</Button>
          <Button disabled>Save Dunning Settings</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dunning Management</CardTitle>
        <CardDescription>
          Configure automatic payment reminder schedules
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label>Enable Dunning</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Automatically send payment reminders
            </Box>
          </Box>
          <Switch
            checked={settings.enabled}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, enabled: checked })
            }
          />
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Reminder Schedule</Box>
          
          <Box sx={{ display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="first-reminder">
                <CalendarTodayIcon sx={{ display: 'inline', mr: 1, height: 16, width: 16 }} />
                First Reminder (days after due)
              </Label>
              <Input
                id="first-reminder"
                type="number"
                min={1}
                max={365}
                value={settings.firstReminderDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    firstReminderDays: parseInt(e.target.value, 10) || 0,
                  })
                }
              />
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="second-reminder">
                <CalendarTodayIcon sx={{ display: 'inline', mr: 1, height: 16, width: 16 }} />
                Second Reminder (days after due)
              </Label>
              <Input
                id="second-reminder"
                type="number"
                min={1}
                max={365}
                value={settings.secondReminderDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    secondReminderDays: parseInt(e.target.value, 10) || 0,
                  })
                }
              />
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="final-notice">
                <CalendarTodayIcon sx={{ display: 'inline', mr: 1, height: 16, width: 16 }} />
                Final Notice (days after due)
              </Label>
              <Input
                id="final-notice"
                type="number"
                min={1}
                max={365}
                value={settings.finalNoticeDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    finalNoticeDays: parseInt(e.target.value, 10) || 0,
                  })
                }
              />
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="auto-suspend">
                <CalendarTodayIcon sx={{ display: 'inline', mr: 1, height: 16, width: 16 }} />
                Auto-Suspend (days after due)
              </Label>
              <Input
                id="auto-suspend"
                type="number"
                min={1}
                max={365}
                value={settings.autoSuspendDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    autoSuspendDays: parseInt(e.target.value, 10) || 0,
                  })
                }
              />
            </Box>
          </Box>
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Notification Channels</Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MailIcon sx={{ height: 16, width: 16 }} />
              <Label>Email Reminders</Label>
            </Box>
            <Switch
              checked={settings.emailEnabled}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, emailEnabled: checked })
              }
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PhoneIcon sx={{ height: 16, width: 16 }} />
              <Label>SMS Reminders</Label>
            </Box>
            <Switch
              checked={settings.smsEnabled}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, smsEnabled: checked })
              }
            />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <NotificationsIcon sx={{ height: 16, width: 16 }} />
              <Label>In-App Notifications</Label>
            </Box>
            <Switch
              checked={settings.inAppEnabled}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, inAppEnabled: checked })
              }
            />
          </Box>
        </Box>

        <Button
          onClick={handleSave}
          disabled={save.isPending || !loaded}
          sx={{ width: '100%' }}
        >
          {save.isPending ? 'Saving…' : 'Save Dunning Settings'}
        </Button>
      </CardContent>
    </Card>
  );
}
