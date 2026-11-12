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
import { useSessionManagement, useSessionSettings } from "@/hooks/useSessionManagement";
import { format } from "date-fns";

import Box from "@mui/material/Box";
import { isBffSessionMode } from "@/lib/web-session/session-mode";
import { BffSessionsPanel } from "@/components/web-session/sessions/BffSessionsPanel";

interface Session { id: string; device_type?: string; browser?: string; os?: string; ip_address?: string; last_active_at: string; is_current: boolean }

/**
 * Feature 42 FR-011: in BFF mode only the privacy-safe sessions panel renders;
 * the legacy rows (IP address, user agent, raw ids) are never fetched.
 */
export default function SessionManagementDashboard() {
  if (isBffSessionMode()) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Session Management" description="View and sign out your active sessions" />
        <BffSessionsPanel />
      </Box>
    );
  }
  return <LegacySessionManagementDashboard />;
}

/** Transitional legacy view (non-BFF builds only; removed at rollout step 6). */
function LegacySessionManagementDashboard() {
  const { sessions, isLoading, revokeSession, revokeAllOtherSessions, error } = useSessionManagement();
  const { data: settings } = useSessionSettings();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const _current = typedSessions.find(s => s.is_current);

  const deviceIcons: Record<string, React.ReactNode> = { desktop: <LaptopIcon sx={{ height: 16, width: 16 }} />, mobile: <SmartphoneIcon sx={{ height: 16, width: 16 }} />, tablet: <DevicesIcon sx={{ height: 16, width: 16 }} /> };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Session Management" description="View and manage your active sessions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Sessions</CardTitle>
            <DevicesIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSessions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Desktop</CardTitle>
            <LaptopIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{desktop.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Mobile</CardTitle>
            <SmartphoneIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{mobile.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Timeout</CardTitle>
            <LogoutIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{settings?.idle_timeout_minutes || 30}m</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div><CardTitle>Active Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></div>
          <Button variant="destructive" size="sm" disabled={revokeAllOtherSessions.isPending} onClick={() => revokeAllOtherSessions.mutate({ keepCurrent: true })}><LogoutIcon sx={{ height: 16, width: 16, mr: 1 }} /> Logout All Others</Button>
        </CardHeader>
        <CardContent>
          {typedSessions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Device</TableHead><TableHead>Browser/OS</TableHead><TableHead>IP</TableHead><TableHead>Last Active</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedSessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {deviceIcons[s.device_type || "unknown"] || <DevicesIcon sx={{ height: 16, width: 16 }} />}
                        {s.device_type || "Unknown"}
                        {s.is_current && <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Current</Badge>}
                      </Box>
                    </TableCell>
                    <TableCell>{s.browser} / {s.os}</TableCell>
                    <TableCell>{s.ip_address || "-"}</TableCell>
                    <TableCell>{s.last_active_at ? format(new Date(s.last_active_at), "MMM d, h:mm a") : "—"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {!s.is_current && <Button size="sm" variant="outline" disabled={revokeSession.isPending} onClick={() => revokeSession.mutate(s.id)}>Revoke</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><DevicesIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No active sessions</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
