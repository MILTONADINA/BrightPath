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
import Box from "@mui/material/Box";

export default function UserSessionsPage() {
  const { t } = useTranslation('pages');
  const { sessions, isLoading, revokeSession, revokeAllSessions, error } = useUserSessions();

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
  const typedSessions = sessions || [];
  const activeSessions = typedSessions.filter(s => !s.revoked_at);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Active Sessions" description="Manage your active sessions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <DevicesIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{activeSessions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'green.600' }}>Active</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Actions</CardTitle>
            <LogoutIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            <Button variant="destructive" size="sm" onClick={() => revokeAllSessions()}>
              Revoke All
            </Button>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Sessions</CardTitle><CardDescription>{activeSessions.length} active sessions</CardDescription></CardHeader>
        <CardContent>
          {activeSessions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Device / Browser</TableHead><TableHead>IP Address</TableHead><TableHead>Last Activity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {activeSessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.user_agent || "Unknown device"}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{s.ip_address || "-"}</TableCell>
                    <TableCell>{formatDistanceToNow(new Date(s.last_activity), { addSuffix: true })}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Active</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" sx={{ color: 'error.main' }} onClick={() => revokeSession(s.id)}>
                        <LogoutIcon sx={{ height: 16, width: 16 }} />
                      </Button>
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
