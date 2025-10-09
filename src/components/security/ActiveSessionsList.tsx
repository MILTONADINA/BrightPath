import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Laptop, Smartphone, Monitor, X } from "lucide-react";
import { useUserSessions } from "@/hooks/useUserSessions";
import { formatDistanceToNow } from "date-fns";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export function ActiveSessionsList() {
  const { sessions, isLoading, revokeSession, revokeAllSessions } = useUserSessions();

  const getDeviceIcon = (userAgent?: string) => {
    if (!userAgent) return <Monitor className="h-4 w-4" />;
    if (userAgent.toLowerCase().includes("mobile")) return <Smartphone className="h-4 w-4" />;
    return <Laptop className="h-4 w-4" />;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>
              Manage devices and sessions accessing your account
            </CardDescription>
          </div>
          {sessions && sessions.length > 1 && (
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
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div>Loading sessions...</div>
        ) : (
          <div className="space-y-3">
            {sessions?.map((session) => (
              <div key={session.id} className="flex items-start justify-between p-3 border rounded-lg">
                <div className="flex gap-3">
                  {getDeviceIcon(session.user_agent)}
                  <div>
                    <p className="font-medium">
                      {session.user_agent?.split(" ")[0] || "Unknown Device"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {session.ip_address || "Unknown IP"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Last active {formatDistanceToNow(new Date(session.last_activity_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => revokeSession(session.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
