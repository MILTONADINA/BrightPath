import { useState } from "react";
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
        return <SmartphoneIcon className="h-5 w-5" />;
      case "tablet":
        return <TabletIcon className="h-5 w-5" />;
      default:
        return <DesktopWindowsIcon className="h-5 w-5" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/50">
            <div className="flex items-center gap-3">
              <ErrorIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Security Tip</p>
                <p className="text-xs text-muted-foreground">
                  If you see an unfamiliar session, revoke it immediately and change your password
                </p>
              </div>
            </div>
          </div>

          {sessions && sessions.length > 1 && (
            <div className="flex justify-end">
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
            </div>
          )}

          <div className="space-y-3">
            {sessions?.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start gap-4 flex-1">
                  <div className="mt-1">{getDeviceIcon(session.device_type)}</div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{session.device_name}</p>
                      {session.is_current && (
                        <Badge variant="default" className="text-xs">
                          Current Session
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <PlaceIcon className="h-3 w-3" />
                        <span>{session.ip_address}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <AccessTimeIcon className="h-3 w-3" />
                        <span>
                          Last active {format(new Date(session.last_active), "PPp")}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {session.user_agent}
                    </p>
                  </div>
                </div>
                {!session.is_current && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setSessionToRevoke(session.id)}
                  >
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>

          {(!sessions || sessions.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">
              <p>No active sessions found</p>
            </div>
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
