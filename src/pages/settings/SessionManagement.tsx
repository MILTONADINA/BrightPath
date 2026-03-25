import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import DeleteIcon from "@mui/icons-material/Delete";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import LogoutIcon from "@mui/icons-material/Logout";
import PublicIcon from "@mui/icons-material/Public";
import SecurityIcon from "@mui/icons-material/Security";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import TabletIcon from "@mui/icons-material/Tablet";
import {
  useActiveSessions,
  useSessionSettings,
  useUpdateSessionSettings,
  useRevokeSession,
  useLogoutAllDevices,
  type Session,
  type SessionSettings,
} from "@/hooks/useSessionManagement";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import Box from "@mui/material/Box";

const deviceIcons: Record<string, React.ElementType> = {
  desktop: Monitor,
  mobile: Smartphone,
  tablet: Tablet,
  unknown: Globe,
};

export default function SessionManagementPage() {
  const { data: sessions, isLoading: sessionsLoading } = useActiveSessions();
  const { data: settings } = useSessionSettings();
  const updateSettings = useUpdateSessionSettings();
  const revokeSession = useRevokeSession();
  const logoutAll = useLogoutAllDevices();

  const [localSettings, setLocalSettings] = useState<Partial<SessionSettings>>(
    {}
  );

  const mergedSettings = { ...settings, ...localSettings };

  const handleSaveSettings = () => {
    updateSettings.mutate(localSettings, {
      onSuccess: () => {
        setLocalSettings({});
        toast.success("Settings saved");
      },
    });
  };

  const handleRevokeSession = (sessionId: string) => {
    revokeSession.mutate(sessionId);
  };

  const handleLogoutAll = () => {
    logoutAll.mutate(false);
  };

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Session Management</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Manage your active sessions and security settings
        </Box>
      </div>

      <Tabs defaultValue="sessions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="sessions">Active Sessions</TabsTrigger>
          <TabsTrigger value="settings">Security Settings</TabsTrigger>
        </TabsList>

        {/* Active Sessions Tab */}
        <TabsContent value="sessions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle>Your Devices</CardTitle>
                <CardDescription>
                  You're currently signed in on {sessions?.length || 0}{" "}
                  device(s)
                </CardDescription>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm">
                    <LogoutIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Logout All Devices
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Logout from all devices?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This will immediately sign you out from all devices and
                      sessions. You'll need to sign in again.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLogoutAll}>
                      Logout All
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardHeader>
            <CardContent>
              {sessionsLoading ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  Loading sessions...
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {sessions?.map((session) => {
                    const DeviceIcon =
                      deviceIcons[session.device_type || "unknown"];
                    return (
                      <div
                        key={session.id}
                        className={`flex items-center justify-between p-4 border rounded-lg ${
                          session.is_current
                            ? "border-primary bg-primary/5"
                            : ""
                        }`}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: '8px' }}>
                            <DeviceIcon sx={{ height: 24, width: 24 }} />
                          </Box>
                          <div>
                            <Box sx={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                              {session.browser} on {session.os}
                              {session.is_current && (
                                <Badge variant="default" sx={{ fontSize: '0.75rem' }}>
                                  Current
                                </Badge>
                              )}
                            </Box>
                            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                              {session.ip_address && `${session.ip_address} • `}
                              Last active{" "}
                              {formatDistanceToNow(
                                new Date(session.last_activity_at),
                                { addSuffix: true }
                              )}
                            </Box>
                          </div>
                        </Box>
                        {!session.is_current && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRevokeSession(session.id)}
                            disabled={revokeSession.isPending}
                          >
                            <DeleteIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  {sessions?.length === 0 && (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No active sessions found
                    </Box>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Settings Tab */}
        <TabsContent value="settings" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 20, width: 20 }} />
                Session Timeouts
              </CardTitle>
              <CardDescription>
                Configure automatic logout settings for security
              </CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Label>Idle Timeout</Label>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {mergedSettings.idle_timeout_minutes} minutes
                    </Box>
                  </Box>
                  <Slider
                    value={[mergedSettings.idle_timeout_minutes || 30]}
                    onValueChange={([v]) =>
                      setLocalSettings((s) => ({
                        ...s,
                        idle_timeout_minutes: v,
                      }))
                    }
                    min={5}
                    max={120}
                    step={5}
                  />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                    Automatically log out after this period of inactivity
                  </Box>
                </div>

                <div>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Label>Max Session Length</Label>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {mergedSettings.absolute_timeout_hours} hours
                    </Box>
                  </Box>
                  <Slider
                    value={[mergedSettings.absolute_timeout_hours || 24]}
                    onValueChange={([v]) =>
                      setLocalSettings((s) => ({
                        ...s,
                        absolute_timeout_hours: v,
                      }))
                    }
                    min={1}
                    max={168}
                    step={1}
                  />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                    Maximum time before requiring re-authentication
                  </Box>
                </div>

                <div>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Label>Remember Me Duration</Label>
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {mergedSettings.remember_me_days} days
                    </Box>
                  </Box>
                  <Slider
                    value={[mergedSettings.remember_me_days || 30]}
                    onValueChange={([v]) =>
                      setLocalSettings((s) => ({ ...s, remember_me_days: v }))
                    }
                    min={1}
                    max={90}
                    step={1}
                  />
                </div>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SecurityIcon sx={{ height: 20, width: 20 }} />
                Advanced Security
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <Label>Maximum Concurrent Sessions</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Limit how many devices can be signed in at once
                  </Box>
                </div>
                <Input
                  type="number"
                  sx={{ width: 80 }}
                  value={mergedSettings.max_concurrent_sessions || 5}
                  onChange={(e) =>
                    setLocalSettings((s) => ({
                      ...s,
                      max_concurrent_sessions: parseInt(e.target.value),
                    }))
                  }
                  min={1}
                  max={10}
                />
              </Box>
            </CardContent>
          </Card>

          {Object.keys(localSettings).length > 0 && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button variant="outline" onClick={() => setLocalSettings({})}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveSettings}
                disabled={updateSettings.isPending}
              >
                Save Changes
              </Button>
            </Box>
          )}
        </TabsContent>
      </Tabs>
    </Box>
  );
}
