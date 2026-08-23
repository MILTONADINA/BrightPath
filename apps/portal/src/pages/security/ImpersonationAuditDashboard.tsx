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

import Box from "@mui/material/Box";

const IMPERSONATION_LOG_WINDOW = 50;

export default function ImpersonationAuditDashboard() {
  const { data: logs, isLoading, error, canAudit } = useImpersonationAudit({ limit: IMPERSONATION_LOG_WINDOW });
  const { data: stats, } = useImpersonationStats("30d");
  const endImpersonation = useEndImpersonation();

  // INV-TRUTH-001 + INV-CONTRACT-004: a role-disabled query is not a
  // successful empty audit trail; render its distinct authorization state.
  if (!canAudit) {
    return <ErrorState title="Administrator access required" message="Impersonation audit is restricted to tenant administrators and owners." />;
  }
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
  const typedLogs = logs || [];
  // INV-TRUTH-004: the 50-row log page cannot substitute for a missing 30-day
  // aggregate; unavailable stats remain visibly unavailable instead of partial.

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Impersonation Audit" description="Security audit of impersonation sessions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sessions (last 30 days)</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.total_sessions ?? "—"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active (last 30 days)</CardTitle>
            <PersonSearchIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.active_sessions ?? "—"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unique impersonators (last 30 days)</CardTitle>
            <PersonSearchIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{stats?.unique_impersonators ?? "—"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg duration (last 30 days)</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.avg_session_duration_minutes == null ? "—" : `${stats.avg_session_duration_minutes} min`}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Impersonation Logs</CardTitle><CardDescription>{typedLogs.length} {typedLogs.length === 1 ? "session" : "sessions"} loaded ({IMPERSONATION_LOG_WINDOW} maximum, newest first)</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Start Time</TableHead><TableHead>Impersonator</TableHead><TableHead>Impersonated</TableHead><TableHead>Reason</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.slice(0, 20).map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{format(new Date(l.started_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{l.impersonator_name || "-"}</TableCell>
                    <TableCell>{l.target_user_name || "-"}</TableCell>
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
