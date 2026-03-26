import { useState } from "react";
import Box from "@mui/material/Box";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import ErrorIcon from "@mui/icons-material/Error";
import PlaceIcon from "@mui/icons-material/Place";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import TabletIcon from "@mui/icons-material/Tablet";
import { useAuth } from "@/contexts/AuthContext";
import { useSessionManagement } from "@/hooks/useSessionManagement";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function SessionManagement() {
  const { session } = useAuth();
  const { sessions, isLoading, revokeSession, revokeAllOtherSessions } = useSessionManagement();
  const [sessionToRevoke, setSessionToRevoke] = useState<string | null>(null);

  const getDeviceIcon = (deviceType: string) => {
    switch (deviceType.toLowerCase()) {
      case "mobile":
        return <SmartphoneIcon sx={{ height: 20, width: 20 }} />;
      case "tablet":
        return <TabletIcon sx={{ height: 20, width: 20 }} />;
      default:
        return <DesktopWindowsIcon sx={{ height: 20, width: 20 }} />;
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Active Sessions</CardTitle>
          <CardDescription>
            Manage your active login sessions across different devices
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <ErrorIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Security Tip</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  If you see an unfamiliar session, revoke it immediately and change your password
                </Box>
              </Box>
            </Box>
          </Box>

          {sessions && sessions.length > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const currentToken = session?.access_token || '';
                  revokeAllOtherSessions.mutate(currentToken);
                }}
              >
                Revoke All Other Sessions
              </Button>
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {sessions?.map((session) => (
              <Box
                key={session.id}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
              >
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, flex: 1 }}>
                  <Box sx={{ mt: 0.5 }}>{getDeviceIcon(session.device_type)}</Box>
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{session.device_name}</Box>
                      {session.is_current && (
                        <Badge variant="default" sx={{ fontSize: '0.75rem' }}>
                          Current Session
                        </Badge>
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PlaceIcon sx={{ height: 12, width: 12 }} />
                        <span>{session.ip_address}</span>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                        <span>
                          Last active {format(new Date(session.last_active), "PPp")}
                        </span>
                      </Box>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {session.user_agent}
                    </Box>
                  </Box>
                </Box>
                {!session.is_current && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setSessionToRevoke(session.id)}
                  >
                    Revoke
                  </Button>
                )}
              </Box>
            ))}
          </Box>

          {(!sessions || sessions.length === 0) && (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <Box component="p">No active sessions found</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={!!sessionToRevoke}
        onOpenChange={() => setSessionToRevoke(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke Session?</AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately log out this device. The user will need to sign in
              again to access their account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => sessionToRevoke && revokeSession.mutate(sessionToRevoke)}
            >
              Revoke Session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
