import { Button } from "@/components/ui/button";
import CloseIcon from "@mui/icons-material/Close";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import LaptopIcon from "@mui/icons-material/Laptop";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useUserSessions } from "@/hooks/useUserSessions";
import { formatDistanceToNow } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function ActiveSessionsList() {
  const { sessions, isLoading, error, revokeSession, revokeAllSessions } = useUserSessions();

  const getDeviceIcon = (userAgent?: string) => {
    if (!userAgent) return <DesktopWindowsIcon sx={{ height: 16, width: 16 }} />;
    if (userAgent.toLowerCase().includes("mobile")) return <SmartphoneIcon sx={{ height: 16, width: 16 }} />;
    return <LaptopIcon sx={{ height: 16, width: 16 }} />;
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>
              Manage devices and sessions accessing your account
            </CardDescription>
          </div>
          {!error && sessions && sessions.length > 1 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  Revoke All Sessions
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Revoke all sessions?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will log you out from all devices. You'll need to sign in again.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => revokeAllSessions()}>
                    Revoke All
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </Box>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState error={error} title="Sessions unavailable" />
        ) : isLoading ? (
          <div>Loading sessions...</div>
        ) : !sessions || sessions.length === 0 ? (
          <Box component="p" sx={{ color: 'text.secondary' }}>No active sessions</Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {sessions?.map((session) => (
              <Box key={session.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                <Box sx={{ display: 'flex', gap: 1.5 }}>
                  {getDeviceIcon(session.user_agent)}
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {session.user_agent?.split(" ")[0] || "Unknown Device"}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {session.ip_address || "Unknown IP"}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Last active {formatDistanceToNow(new Date(session.last_active_at), { addSuffix: true })}
                    </Box>
                  </div>
                </Box>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => revokeSession(session.id)}
                  aria-label="Revoke session"
                >
                  <CloseIcon sx={{ height: 16, width: 16 }} />
                </Button>
              </Box>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
