/**
 * Session Management Dashboard
 * View and manage active sessions
 */

import DevicesIcon from "@mui/icons-material/Devices";
import { ErrorState } from "@/components/shared/ErrorState";
import LaptopIcon from "@mui/icons-material/Laptop";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import LogoutIcon from "@mui/icons-material/Logout";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSessionManagement } from "@/hooks/useSessionManagement";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Session { id: string; device_type?: string; browser?: string; os?: string; ip_address?: string; last_activity_at: string; is_current: boolean }

export default function SessionManagementDashboard() {
  const { t } = useTranslation('pages');
  const { sessions, isLoading, settings, revokeSession, logoutAllDevices, error } = useSessionManagement();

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
  const desktop = typedSessions.filter(s => s.device_type === "desktop");
  const mobile = typedSessions.filter(s => s.device_type === "mobile");
  const current = typedSessions.find(s => s.is_current);

  const deviceIcons: Record<string, React.ReactNode> = { desktop: <LaptopIcon className="h-4 w-4" />, mobile: <SmartphoneIcon className="h-4 w-4" />, tablet: <DevicesIcon className="h-4 w-4" /> };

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
            <CardTitle className="text-sm font-medium">Desktop</CardTitle>
            <LaptopIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{desktop.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mobile</CardTitle>
            <SmartphoneIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{mobile.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Timeout</CardTitle>
            <LogoutIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{settings?.idle_timeout_minutes || 30}m</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex justify-between items-center">
          <div><CardTitle>Active Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></div>
          <Button variant="destructive" size="sm" onClick={() => logoutAllDevices(true)}><LogoutIcon className="h-4 w-4 mr-2" /> Logout All Others</Button>
        </CardHeader>
        <CardContent>
          {typedSessions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Device</TableHead><TableHead>Browser/OS</TableHead><TableHead>IP</TableHead><TableHead>Last Active</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedSessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {deviceIcons[s.device_type || "unknown"] || <DevicesIcon className="h-4 w-4" />}
                        {s.device_type || "Unknown"}
                        {s.is_current && <Badge className="bg-green-100 text-green-800">Current</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>{s.browser} / {s.os}</TableCell>
                    <TableCell>{s.ip_address || "-"}</TableCell>
                    <TableCell>{format(new Date(s.last_activity_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell className="text-center">
                      {!s.is_current && <Button size="sm" variant="outline" onClick={() => revokeSession(s.id)}>Revoke</Button>}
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
