/**
 * Session Management
 * View and manage active sessions
 */

import DevicesIcon from "@mui/icons-material/Devices";
import { ErrorState } from "@/components/shared/ErrorState";
import ComputerIcon from "@mui/icons-material/Computer";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import TabletIcon from "@mui/icons-material/Tablet";
import LogoutIcon from "@mui/icons-material/Logout";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useSessionManagement } from "@/hooks/useSessionManagement";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Session { id: string; device_type?: string; browser?: string; os?: string; ip_address?: string; location?: string; last_activity_at: string; is_current: boolean; }

export default function SessionManagementPage() {
  const { t } = useTranslation('pages');
  const { sessions, isLoading, revokeSession, revokeAllOtherSessions, error } = useSessionManagement();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedSessions = (sessions || []) as Session[];
  const current = typedSessions.find(s => s.is_current);
  const other = typedSessions.filter(s => !s.is_current);

  const getDeviceIcon = (type?: string) => {
    if (type === "mobile") return <PhoneAndroidIcon className="h-5 w-5" />;
    if (type === "tablet") return <TabletIcon className="h-5 w-5" />;
    return <ComputerIcon className="h-5 w-5" />;
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Session Management" description="View and manage your active sessions" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
            <DevicesIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedSessions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Other Devices</CardTitle>
            <DevicesIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{other.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Idle Timeout</CardTitle>
            <DevicesIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">30 min</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Max Sessions</CardTitle>
            <DevicesIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">5</div></CardContent>
        </Card>
      </div>

      {other.length > 0 && (
        <div className="flex justify-end">
          <Button variant="destructive" onClick={() => revokeAllOtherSessions.mutate()}><LogoutIcon className="h-4 w-4 mr-2" />Logout All Other Devices</Button>
        </div>
      )}

      {current && (
        <Card>
          <CardHeader><CardTitle>Current Session</CardTitle><CardDescription>This device</CardDescription></CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="p-3 bg-green-100 rounded-full">{getDeviceIcon(current.device_type)}</div>
              <div className="flex-1">
                <div className="font-medium">{current.browser || "Unknown"} on {current.os || "Unknown"}</div>
                <div className="text-sm text-muted-foreground">{current.ip_address} • {current.location || "Unknown location"}</div>
              </div>
              <Badge className="bg-green-100 text-green-800">Current</Badge>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Other Sessions</CardTitle><CardDescription>{other.length} sessions on other devices</CardDescription></CardHeader>
        <CardContent>
          {other.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Device</TableHead><TableHead>Browser / OS</TableHead><TableHead>Location</TableHead><TableHead>Last Activity</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {other.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell><div className="flex items-center gap-2">{getDeviceIcon(session.device_type)}<span className="capitalize">{session.device_type || "Unknown"}</span></div></TableCell>
                    <TableCell>{session.browser || "Unknown"} / {session.os || "Unknown"}</TableCell>
                    <TableCell>{session.location || session.ip_address || "Unknown"}</TableCell>
                    <TableCell>{format(new Date(session.last_activity_at), "MMM d, HH:mm")}</TableCell>
                    <TableCell className="text-right"><Button size="sm" variant="destructive" onClick={() => revokeSession.mutate(session.id)}>Logout</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><DevicesIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No other sessions</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
