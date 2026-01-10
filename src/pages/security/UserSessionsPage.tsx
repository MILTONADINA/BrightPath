/**
 * User Sessions Page
 * View and manage active user sessions
 */

import DevicesIcon from "@mui/icons-material/Devices";
import { ErrorState } from "@/components/shared/ErrorState";
import LogoutIcon from "@mui/icons-material/Logout";
import SecurityIcon from "@mui/icons-material/Security";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useUserSessions } from "@/hooks/useUserSessions";
import { formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

export default function UserSessionsPage() {
  const { t } = useTranslation('pages');
  const { sessions, isLoading, revokeSession, revokeAllSessions, error } = useUserSessions();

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
  const typedSessions = sessions || [];
  const activeSessions = typedSessions.filter(s => !s.revoked_at);

  return (
    <div className="space-y-6">
      <PageHeader title="Active Sessions" description="Manage your active sessions" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <DevicesIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{activeSessions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <SecurityIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-green-600">Active</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Actions</CardTitle>
            <LogoutIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <Button variant="destructive" size="sm" onClick={() => revokeAllSessions()}>
              Revoke All
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Sessions</CardTitle><CardDescription>{activeSessions.length} active sessions</CardDescription></CardHeader>
        <CardContent>
          {activeSessions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Device / Browser</TableHead><TableHead>IP Address</TableHead><TableHead>Last Activity</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {activeSessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="max-w-[200px] truncate">{s.user_agent || "Unknown device"}</TableCell>
                    <TableCell className="font-mono">{s.ip_address || "-"}</TableCell>
                    <TableCell>{formatDistanceToNow(new Date(s.last_activity), { addSuffix: true })}</TableCell>
                    <TableCell className="text-center"><Badge className="bg-green-100 text-green-800">Active</Badge></TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" className="text-red-600" onClick={() => revokeSession(s.id)}>
                        <LogoutIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><DevicesIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No active sessions</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
