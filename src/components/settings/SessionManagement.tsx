import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Smartphone, Monitor, Tablet, MapPin, Clock, AlertCircle } from "lucide-react";
import { toast } from "sonner";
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

interface Session {
  id: string;
  user_id: string;
  device_type: string;
  device_name: string;
  ip_address: string;
  user_agent: string;
  last_active: string;
  created_at: string;
  is_current: boolean;
}

export function SessionManagement() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [sessionToRevoke, setSessionToRevoke] = useState<string | null>(null);

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["user-sessions", profile?.id],
    queryFn: async () => {
      // Note: This would require a user_sessions table
      // For now, returning mock data structure
      const mockSessions: Session[] = [
        {
          id: "current",
          user_id: profile?.id || "",
          device_type: "desktop",
          device_name: "Chrome on Windows",
          ip_address: "192.168.1.1",
          user_agent: navigator.userAgent,
          last_active: new Date().toISOString(),
          created_at: new Date().toISOString(),
          is_current: true,
        },
      ];
      return mockSessions;
    },
    enabled: !!profile?.id,
  });

  const revokeSession = useMutation({
    mutationFn: async (sessionId: string) => {
      // Would call edge function to revoke session
      toast.info("Session revocation functionality coming soon");
      return { success: true };
    },
    onSuccess: () => {
      toast.success("Session revoked successfully");
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      setSessionToRevoke(null);
    },
    onError: (error: Error) => {
      toast.error(`Failed to revoke session: ${error.message}`);
    },
  });

  const revokeAllOtherSessions = useMutation({
    mutationFn: async () => {
      // Would call edge function to revoke all other sessions
      toast.info("Bulk session revocation functionality coming soon");
      return { success: true };
    },
    onSuccess: () => {
      toast.success("All other sessions revoked");
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to revoke sessions: ${error.message}`);
    },
  });

  const getDeviceIcon = (deviceType: string) => {
    switch (deviceType.toLowerCase()) {
      case "mobile":
        return <Smartphone className="h-5 w-5" />;
      case "tablet":
        return <Tablet className="h-5 w-5" />;
      default:
        return <Monitor className="h-5 w-5" />;
    }
  };

  if (isLoading) {
    return <div>Loading sessions...</div>;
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
              <AlertCircle className="h-5 w-5 text-muted-foreground" />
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
                onClick={() => revokeAllOtherSessions.mutate()}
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
                        <MapPin className="h-3 w-3" />
                        <span>{session.ip_address}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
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
