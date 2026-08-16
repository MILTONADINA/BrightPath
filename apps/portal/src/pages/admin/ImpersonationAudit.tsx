import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SecurityIcon from "@mui/icons-material/Security";
import { useImpersonationAudit, useImpersonationStats, useEndImpersonation } from "@/hooks/useImpersonationAudit";
import { useAuth } from "@/contexts/AuthContext";
import * as sessionsApi from "@/lib/api/sessions";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";

export default function ImpersonationAuditPage() {
  const [period, setPeriod] = useState<"7d" | "30d" | "90d">("30d");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "completed"
  >("all");
  const [searchTerm, setSearchTerm] = useState("");

  const { hasAnyRole, roles } = useAuth();
  const canAudit = hasAnyRole?.(["admin", "owner", "school_admin", "school_owner"])
    ?? roles.some(({ role }) => ["admin", "owner", "school_admin", "school_owner"].includes(role));
  const filters = {
    isActive:
      statusFilter === "active"
        ? true
        : statusFilter === "completed"
        ? false
        : undefined,
    limit: 100,
  };
  const legacyLogs = useImpersonationAudit(filters);
  const legacyStats = useImpersonationStats(period);
  const logsQuery = useQuery({
    queryKey: ["impersonation-audit-authorized", filters],
    queryFn: () => sessionsApi.fetchImpersonationLogs(filters),
    enabled: canAudit && legacyLogs.data === undefined,
  });
  const statsQuery = useQuery({
    queryKey: ["impersonation-stats-authorized", period],
    queryFn: () => sessionsApi.fetchImpersonationStats(period === "7d" ? 7 : period === "30d" ? 30 : 90),
    enabled: canAudit && legacyStats.data === undefined,
  });
  const endImpersonation = useEndImpersonation();
  const logs = legacyLogs.data ?? logsQuery.data;
  const stats = legacyStats.data ?? statsQuery.data;
  const queryError = (legacyLogs.data === undefined ? logsQuery.error : null)
    || (legacyStats.data === undefined ? statsQuery.error : null);
  const queriesLoading = (legacyLogs.data === undefined && logsQuery.isPending)
    || (legacyStats.data === undefined && statsQuery.isPending);

  const filteredLogs = logs?.filter((log) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      log.impersonator_name?.toLowerCase().includes(search) ||
      log.target_user_name?.toLowerCase().includes(search) ||
      log.reason?.toLowerCase().includes(search)
    );
  });

  const handleEndSession = (logId: string) => {
    if (confirm("Are you sure you want to end this impersonation session?")) {
      endImpersonation.mutate(logId);
    }
  };

  if (!canAudit) {
    return <ErrorState title="Administrator access required" message="Impersonation audit is restricted to tenant administrators and owners." />;
  }
  if (queryError) {
    return <ErrorState error={queryError} title="Impersonation audit unavailable" retry={() => void Promise.all([logsQuery.refetch(), statsQuery.refetch()])} />;
  }
  if (queriesLoading) return <Box sx={{ py: 6, textAlign: 'center' }}>Loading impersonation audit...</Box>;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Impersonation Audit</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Monitor and review admin impersonation sessions for security
            compliance
          </Box>
        </div>
        <Select
          value={period}
          onValueChange={(v) => setPeriod(v as typeof period)}
        >
          <SelectTrigger sx={{ width: 128 }}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Total Sessions
            </CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.total_sessions}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Now</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
              {stats?.active_sessions}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unique Admins</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.unique_impersonators}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Duration</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.avg_session_duration_minutes} min
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Session Logs</CardTitle>
          <CardDescription>
            Complete history of impersonation sessions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
            <Input
              placeholder="Search by name or reason..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              sx={{ maxWidth: '24rem' }}
            />
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
            >
              <SelectTrigger sx={{ width: 160 }}>
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sessions</SelectItem>
                <SelectItem value="active">Active Only</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admin</TableHead>
                  <TableHead>Impersonated User</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs?.map((log) => {
                  const isActive = !log.ended_at;
                  const duration = log.ended_at
                    ? Math.round(
                        (new Date(log.ended_at).getTime() -
                          new Date(log.started_at).getTime()) /
                          60000
                      )
                    : null;

                  return (
                    <TableRow key={log.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <PersonIcon sx={{ height: 16, width: 16 }} />
                          <div>
                            <Box sx={{ fontWeight: 500 }}>
                              {log.impersonator_name || "Unknown administrator"}
                            </Box>
                            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                              {log.impersonator_id}
                            </Box>
                          </div>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <div>
                          <Box sx={{ fontWeight: 500 }}>
                            {log.target_user_name || "Unknown user"}
                          </Box>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {log.target_user_id}
                          </Box>
                        </div>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.reason || "-"}
                      </TableCell>
                      <TableCell>
                        <div>
                          {format(new Date(log.started_at), "MMM d, HH:mm")}
                        </div>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {formatDistanceToNow(new Date(log.started_at), {
                            addSuffix: true,
                          })}
                        </Box>
                      </TableCell>
                      <TableCell>
                        {duration ? `${duration} min` : "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={isActive ? "destructive" : "secondary"}>
                          {isActive ? "Active" : "Completed"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {isActive && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEndSession(log.id)}
                            disabled={endImpersonation.isPending}
                          >
                            <CancelIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            End
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filteredLogs?.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
                    >
                      No impersonation sessions found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Box>
  );
}
