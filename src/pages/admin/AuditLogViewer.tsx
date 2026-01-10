/**
 * Audit Log Viewer
 * View system audit logs
 */

import { useState } from "react";
import HistoryIcon from "@mui/icons-material/History";
import PersonIcon from "@mui/icons-material/Person";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAuditLogs } from "@/hooks/useAuditLogs";
import { ErrorState } from "@/components/shared/ErrorState";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface AuditLog { id: string; user_id: string; action: string; entity_type: string; entity_id?: string; ip_address?: string; created_at: string; }

export default function AuditLogViewer() {
  const { t } = useTranslation('pages');
  const [actionFilter, setActionFilter] = useState<string | undefined>();
  const [entityFilter, setEntityFilter] = useState<string | undefined>();

  const { logs, isLoading, error } = useAuditLogs({ action: actionFilter, entity_type: entityFilter });

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load audit logs"
        message="Please try again or contact support."
      />
    );
  }

  const typedLogs = (logs || []) as AuditLog[];
  const actions = Array.from(new Set(typedLogs.map(l => l.action)));
  const entities = Array.from(new Set(typedLogs.map(l => l.entity_type)));

  const actionIcons: Record<string, JSX.Element> = { create: <AddIcon className="h-4 w-4 text-green-500" />, update: <EditIcon className="h-4 w-4 text-blue-500" />, delete: <DeleteIcon className="h-4 w-4 text-red-500" />, login: <PersonIcon className="h-4 w-4 text-purple-500" /> };
  const actionColors: Record<string, string> = { create: "bg-green-100 text-green-800", update: "bg-blue-100 text-blue-800", delete: "bg-red-100 text-red-800", login: "bg-purple-100 text-purple-800", logout: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Audit Logs" description="View system activity logs" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <HistoryIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedLogs.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Creates</CardTitle>
            <AddIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedLogs.filter(l => l.action === "create").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Updates</CardTitle>
            <EditIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{typedLogs.filter(l => l.action === "update").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Deletes</CardTitle>
            <DeleteIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{typedLogs.filter(l => l.action === "delete").length}</div></CardContent>
        </Card>
      </div>

      <div className="flex gap-4 flex-wrap">
        <div className="space-y-1">
          <Label>Action</Label>
          <Select value={actionFilter || "all"} onValueChange={(v) => setActionFilter(v === "all" ? undefined : v)}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="All actions" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Actions</SelectItem>{actions.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Entity Type</Label>
          <Select value={entityFilter || "all"} onValueChange={(v) => setEntityFilter(v === "all" ? undefined : v)}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="All entities" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Entities</SelectItem>{entities.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Activity Log</CardTitle><CardDescription>{typedLogs.length} events (max 100)</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Timestamp</TableHead><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>User</TableHead><TableHead>IP Address</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-sm">{format(new Date(log.created_at), "MMM d, yyyy HH:mm:ss")}</TableCell>
                    <TableCell><div className="flex items-center gap-2">{actionIcons[log.action] || <HistoryIcon className="h-4 w-4" />}<Badge className={actionColors[log.action] || ""}>{log.action}</Badge></div></TableCell>
                    <TableCell><span className="font-mono text-sm">{log.entity_type}</span>{log.entity_id && <span className="text-xs text-muted-foreground ml-1">({log.entity_id.slice(0, 8)}...)</span>}</TableCell>
                    <TableCell className="font-mono text-sm">{log.user_id?.slice(0, 8)}...</TableCell>
                    <TableCell className="font-mono text-sm">{log.ip_address || "-"}</TableCell>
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
