/**
 * Audit Logs Dashboard
 * View and manage audit logs for security tracking
 */

import HistoryIcon from "@mui/icons-material/History";
import { ErrorState } from "@/components/shared/ErrorState";
import SecurityIcon from "@mui/icons-material/Security";
import PersonIcon from "@mui/icons-material/Person";
import SettingsIcon from "@mui/icons-material/Settings";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useAuditLogs } from "@/hooks/useAuditLogs";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface AuditLog { id: string; action?: string; entity_type?: string; entity_id?: string; user_id?: string; ip_address?: string; created_at: string }

export default function AuditLogsDashboard() {
  const { t } = useTranslation('pages');
  const { logs, isLoading, error } = useAuditLogs();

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
  const typedLogs = (logs || []) as AuditLog[];
  const createActions = typedLogs.filter(l => l.action === "create");
  const updateActions = typedLogs.filter(l => l.action === "update");
  const deleteActions = typedLogs.filter(l => l.action === "delete");

  const actionColors: Record<string, string> = { create: "bg-green-100 text-green-800", update: "bg-blue-100 text-blue-800", delete: "bg-red-100 text-red-800", login: "bg-purple-100 text-purple-800", logout: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Audit Logs" description="View system activity logs" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Logs</CardTitle>
            <HistoryIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedLogs.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Creates</CardTitle>
            <SettingsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{createActions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Updates</CardTitle>
            <SecurityIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{updateActions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Deletes</CardTitle>
            <PersonIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{deleteActions.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Logs</CardTitle><CardDescription>{typedLogs.length} entries</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Time</TableHead><TableHead className="text-center">Action</TableHead><TableHead>Entity</TableHead><TableHead>Entity ID</TableHead><TableHead>IP Address</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.slice(0, 20).map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{format(new Date(l.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell className="text-center"><Badge className={actionColors[l.action || ""] || ""}>{l.action || "-"}</Badge></TableCell>
                    <TableCell className="font-medium">{l.entity_type || "-"}</TableCell>
                    <TableCell className="font-mono text-xs max-w-[100px] truncate">{l.entity_id || "-"}</TableCell>
                    <TableCell>{l.ip_address || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><HistoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No audit logs</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
