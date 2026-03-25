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
import Box from "@mui/material/Box";

interface Session { id: string; device_type?: string; browser?: string; os?: string; ip_address?: string; location?: string; last_activity_at: string; is_current: boolean; }

export default function SessionManagementPage() {
  const { t } = useTranslation('pages');
  const { sessions, isLoading, revokeSession, revokeAllOtherSessions, error } = useSessionManagement();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    if (type === "mobile") return <PhoneAndroidIcon sx={{ height: 20, width: 20 }} />;
    if (type === "tablet") return <TabletIcon sx={{ height: 20, width: 20 }} />;
    return <ComputerIcon sx={{ height: 20, width: 20 }} />;
  };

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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Other Devices</CardTitle>
            <DevicesIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{other.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Idle Timeout</CardTitle>
            <DevicesIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>30 min</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Max Sessions</CardTitle>
            <DevicesIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>5</Box></CardContent>
        </Card>
      </Box>

      {other.length > 0 && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="destructive" onClick={() => revokeAllOtherSessions.mutate()}><LogoutIcon sx={{ height: 16, width: 16, mr: 1 }} />Logout All Other Devices</Button>
        </Box>
      )}

      {current && (
        <Card>
          <CardHeader><CardTitle>Current Session</CardTitle><CardDescription>This device</CardDescription></CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, bgcolor: 'green.50', borderRadius: '8px', border: 1, borderColor: 'green.200' }}>
              <Box sx={{ p: 1.5, bgcolor: 'green.100', borderRadius: '9999px' }}>{getDeviceIcon(current.device_type)}</Box>
              <Box sx={{ flex: 1 }}>
                <Box sx={{ fontWeight: 500 }}>{current.browser || "Unknown"} on {current.os || "Unknown"}</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{current.ip_address} • {current.location || "Unknown location"}</Box>
              </Box>
              <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Current</Badge>
            </Box>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Other Sessions</CardTitle><CardDescription>{other.length} sessions on other devices</CardDescription></CardHeader>
        <CardContent>
          {other.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Device</TableHead><TableHead>Browser / OS</TableHead><TableHead>Location</TableHead><TableHead>Last Activity</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {other.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{getDeviceIcon(session.device_type)}<Box component="span" sx={{ textTransform: 'capitalize' }}>{session.device_type || "Unknown"}</Box></Box></TableCell>
                    <TableCell>{session.browser || "Unknown"} / {session.os || "Unknown"}</TableCell>
                    <TableCell>{session.location || session.ip_address || "Unknown"}</TableCell>
                    <TableCell>{format(new Date(session.last_activity_at), "MMM d, HH:mm")}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}><Button size="sm" variant="destructive" onClick={() => revokeSession.mutate(session.id)}>Logout</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><DevicesIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No other sessions</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
