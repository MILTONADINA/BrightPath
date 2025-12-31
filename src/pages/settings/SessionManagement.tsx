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
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Session Management</h1>
        <p className="text-muted-foreground">
          Manage your active sessions and security settings
        </p>
      </div>

      <Tabs defaultValue="sessions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="sessions">Active Sessions</TabsTrigger>
          <TabsTrigger value="settings">Security Settings</TabsTrigger>
        </TabsList>

        {/* Active Sessions Tab */}
        <TabsContent value="sessions" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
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
                    <LogoutIcon className="h-4 w-4 mr-2" />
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
                <div className="text-center py-8 text-muted-foreground">
                  Loading sessions...
                </div>
              ) : (
                <div className="space-y-4">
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
                        <div className="flex items-center gap-4">
                          <div className="p-2 bg-muted rounded-lg">
                            <DeviceIcon className="h-6 w-6" />
                          </div>
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              {session.browser} on {session.os}
                              {session.is_current && (
                                <Badge variant="default" className="text-xs">
                                  Current
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {session.ip_address && `${session.ip_address} • `}
                              Last active{" "}
                              {formatDistanceToNow(
                                new Date(session.last_activity_at),
                                { addSuffix: true }
                              )}
                            </div>
                          </div>
                        </div>
                        {!session.is_current && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRevokeSession(session.id)}
                            disabled={revokeSession.isPending}
                          >
                            <DeleteIcon className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  {sessions?.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      No active sessions found
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Settings Tab */}
        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AccessTimeIcon className="h-5 w-5" />
                Session Timeouts
              </CardTitle>
              <CardDescription>
                Configure automatic logout settings for security
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Idle Timeout</Label>
                    <span className="text-sm text-muted-foreground">
                      {mergedSettings.idle_timeout_minutes} minutes
                    </span>
                  </div>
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
                  <p className="text-sm text-muted-foreground mt-1">
                    Automatically log out after this period of inactivity
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Max Session Length</Label>
                    <span className="text-sm text-muted-foreground">
                      {mergedSettings.absolute_timeout_hours} hours
                    </span>
                  </div>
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
                  <p className="text-sm text-muted-foreground mt-1">
                    Maximum time before requiring re-authentication
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Remember Me Duration</Label>
                    <span className="text-sm text-muted-foreground">
                      {mergedSettings.remember_me_days} days
                    </span>
                  </div>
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
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SecurityIcon className="h-5 w-5" />
                Advanced Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Maximum Concurrent Sessions</Label>
                  <p className="text-sm text-muted-foreground">
                    Limit how many devices can be signed in at once
                  </p>
                </div>
                <Input
                  type="number"
                  className="w-20"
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
              </div>
            </CardContent>
          </Card>

          {Object.keys(localSettings).length > 0 && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLocalSettings({})}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveSettings}
                disabled={updateSettings.isPending}
              >
                Save Changes
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
