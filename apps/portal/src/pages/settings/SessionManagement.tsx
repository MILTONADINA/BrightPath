import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DeleteIcon from "@mui/icons-material/Delete";
import LogoutIcon from "@mui/icons-material/Logout";
import MonitorIcon from "@mui/icons-material/Monitor";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import TabletIcon from "@mui/icons-material/Tablet";
import PublicIcon from "@mui/icons-material/Public";
import {
  useUpdateSessionSettings,
  useRevokeSession,
  useLogoutAllDevices,
  type SessionSettings } from "@/hooks/useSessionManagement";
import { useCompleteSessionInventory } from "@/components/settings/use-complete-session-inventory";
import * as sessionsApi from "@/lib/api/sessions";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { SecuritySettingsTab } from "./SecuritySettingsTab";
import { parseTypedFailure } from "@/lib/api/validationFailure";

const deviceIcons: Record<string, React.ElementType> = {
  desktop: MonitorIcon,
  mobile: SmartphoneIcon,
  tablet: TabletIcon,
  unknown: PublicIcon,
};

// Seed every session-policy field so the settings labels never render blank
// while the query is loading or if the API omits a field.
const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  idle_timeout_minutes: 30,
  absolute_timeout_hours: 24,
  remember_me_days: 30,
  max_concurrent_sessions: 5,
  require_2fa_after_days: 7,
};

export default function SessionManagementPage() {
  const inventory = useCompleteSessionInventory();
  const sessions = inventory.data?.sessions;
  const settingsQuery = useQuery<SessionSettings>({
    queryKey: ["authoritative-session-settings"],
    queryFn: async () => {
      const [sessionSettings, securitySettings] = await Promise.all([
        sessionsApi.fetchTenantSessionSettings(),
        sessionsApi.fetchSecuritySettings(),
      ]);
      return {
        ...(sessionSettings as unknown as SessionSettings),
        enforcement: securitySettings.enforcement,
      };
    },
  });
  const updateSettings = useUpdateSessionSettings();
  const revokeSession = useRevokeSession();
  const logoutAll = useLogoutAllDevices();

  const [localSettings, setLocalSettings] = useState<Partial<SessionSettings>>(
    {}
  );

  const mergedSettings = { ...DEFAULT_SESSION_SETTINGS, ...settingsQuery.data, ...localSettings };

  // US-53.2: inline field errors from the typed failure's field paths.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSaveSettings = () => {
    setFieldErrors({});
    updateSettings.mutate(localSettings, {
      onSuccess: () => {
        setLocalSettings({});
        toast.success("Settings saved");
      },
      onError: (error) => setFieldErrors(parseTypedFailure(error).fieldErrors),
    });
  };

  const handleRevokeSession = (sessionId: string) => {
    revokeSession.mutate(sessionId);
  };

  const handleLogoutAll = () => {
    logoutAll.mutate({ keepCurrent: false });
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
                  {inventory.data?.complete ? "You're currently signed in on" : "At least"}{" "}
                  {sessions?.length ?? 0} device(s)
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
              {inventory.isLoading ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  Loading sessions...
                </Box>
              ) : inventory.error ? (
                <ErrorState error={inventory.error} title="Sessions unavailable" retry={() => void inventory.refetch()} />
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {inventory.data && !inventory.data.complete && !inventory.data.verificationPending && (
                    <Alert severity="error">
                      <AlertTitle>Session inventory is incomplete</AlertTitle>
                      Other active devices could not be enumerated. Retry before treating this as a complete device list.
                      <Box sx={{ mt: 1 }}>
                        <Button variant="outline" size="sm" onClick={() => void inventory.refetch()}>Retry inventory</Button>
                      </Box>
                    </Alert>
                  )}
                  {sessions?.map((session) => {
                    const DeviceIcon =
                      deviceIcons[session.device_type || "unknown"];
                    return (
                      <Box
                        key={session.id}
                        sx={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          p: 2, border: 1, borderRadius: 2,
                          borderColor: session.is_current ? 'primary.main' : 'divider',
                          bgcolor: session.is_current ? 'action.selected' : 'transparent',
                        }}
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
                                new Date(session.last_active_at),
                                { addSuffix: true }
                              )}
                            </Box>
                          </div>
                        </Box>
                        {!session.is_current && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Revoke session"
                            onClick={() => handleRevokeSession(session.id)}
                            disabled={revokeSession.isPending}
                          >
                            <DeleteIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        )}
                      </Box>
                    );
                  })}
                  {inventory.data?.complete && sessions?.length === 0 && (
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
          {settingsQuery.isPending ? (
            <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>Loading security settings...</Box>
          ) : settingsQuery.error ? (
            <ErrorState error={settingsQuery.error} title="Session policy unavailable" retry={() => void settingsQuery.refetch()} />
          ) : (
            <SecuritySettingsTab
              mergedSettings={mergedSettings}
              localSettings={localSettings}
              setLocalSettings={setLocalSettings}
              handleSaveSettings={handleSaveSettings}
              isSaving={updateSettings.isPending}
              fieldErrors={fieldErrors}
              sessionPolicyEnforced={settingsQuery.data?.enforcement?.session_policy === true}
            />
          )}
        </TabsContent>
      </Tabs>
    </Box>
  );
}
