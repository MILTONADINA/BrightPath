/**
 * Impersonation Audit Dashboard
 * View and manage impersonation logs for security auditing
 */

import SecurityIcon from "@mui/icons-material/Security";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonSearchIcon from "@mui/icons-material/PersonSearch";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import StopIcon from "@mui/icons-material/Stop";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useImpersonationAudit, useImpersonationStats, useEndImpersonation } from "@/hooks/useImpersonationAudit";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface ImpersonationLog { id: string; impersonator?: { first_name?: string; last_name?: string }; impersonated?: { first_name?: string; last_name?: string }; reason?: string; started_at: string; ended_at?: string }

export default function ImpersonationAuditDashboard() {
  const { t } = useTranslation('pages');
  const { data: logs, isLoading, error: logsError } = useImpersonationAudit({ limit: 50 });
  const { data: stats, error: statsError } = useImpersonationStats("30d");
  const endImpersonation = useEndImpersonation();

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
  const typedLogs = (logs || []) as ImpersonationLog[];
  const activeLogs = typedLogs.filter(l => !l.ended_at);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Impersonation Audit" description="Security audit of impersonation sessions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sessions</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalSessions || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <PersonSearchIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.activeSessions || activeLogs.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unique Impersonators</CardTitle>
            <PersonSearchIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{stats?.uniqueImpersonators || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Duration</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.averageDuration || 0} min</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Impersonation Logs</CardTitle><CardDescription>{typedLogs.length} sessions (last 30 days)</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Start Time</TableHead><TableHead>Impersonator</TableHead><TableHead>Impersonated</TableHead><TableHead>Reason</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.slice(0, 20).map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{format(new Date(l.started_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{l.impersonator?.first_name} {l.impersonator?.last_name}</TableCell>
                    <TableCell>{l.impersonated?.first_name} {l.impersonated?.last_name}</TableCell>
                    <TableCell sx={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.reason || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge className={l.ended_at ? "bg-green-100 text-green-800" : "bg-orange-100 text-orange-800"}>
                        {l.ended_at ? "Ended" : "Active"}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {!l.ended_at && (
                        <Button size="sm" variant="outline" onClick={() => endImpersonation.mutate(l.id)} sx={{ color: 'error.main' }}>
                          <StopIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> End
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SecurityIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No impersonation logs</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
