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

interface ImpersonationLog { id: string; impersonator?: { first_name?: string; last_name?: string }; impersonated?: { first_name?: string; last_name?: string }; reason?: string; started_at: string; ended_at?: string }

export default function ImpersonationAuditDashboard() {
  const { t } = useTranslation('pages');
  const { data: logs, isLoading, error: logsError } = useImpersonationAudit({ limit: 50 });
  const { data: stats, error: statsError } = useImpersonationStats("30d");
  const endImpersonation = useEndImpersonation();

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
  const typedLogs = (logs || []) as ImpersonationLog[];
  const activeLogs = typedLogs.filter(l => !l.ended_at);

  return (
    <div className="space-y-6">
      <PageHeader title="Impersonation Audit" description="Security audit of impersonation sessions" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
            <SecurityIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats?.totalSessions || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <PersonSearchIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{stats?.activeSessions || activeLogs.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unique Impersonators</CardTitle>
            <PersonSearchIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{stats?.uniqueImpersonators || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Duration</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{stats?.averageDuration || 0} min</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Impersonation Logs</CardTitle><CardDescription>{typedLogs.length} sessions (last 30 days)</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Start Time</TableHead><TableHead>Impersonator</TableHead><TableHead>Impersonated</TableHead><TableHead>Reason</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.slice(0, 20).map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{format(new Date(l.started_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell className="font-medium">{l.impersonator?.first_name} {l.impersonator?.last_name}</TableCell>
                    <TableCell>{l.impersonated?.first_name} {l.impersonated?.last_name}</TableCell>
                    <TableCell className="max-w-[150px] truncate">{l.reason || "-"}</TableCell>
                    <TableCell className="text-center">
                      <Badge className={l.ended_at ? "bg-green-100 text-green-800" : "bg-orange-100 text-orange-800"}>
                        {l.ended_at ? "Ended" : "Active"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      {!l.ended_at && (
                        <Button size="sm" variant="outline" onClick={() => endImpersonation.mutate(l.id)} className="text-red-600">
                          <StopIcon className="h-4 w-4 mr-1" /> End
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><SecurityIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No impersonation logs</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
