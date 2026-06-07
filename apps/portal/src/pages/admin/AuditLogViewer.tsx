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

import Box from "@mui/material/Box";

interface AuditLog { id: string; user_id: string; action: string; entity_type: string; entity_id?: string; ip_address?: string; created_at: string; }

export default function AuditLogViewer() {

  const [actionFilter, setActionFilter] = useState<string | undefined>();
  const [entityFilter, setEntityFilter] = useState<string | undefined>();

  const { logs, isLoading, error } = useAuditLogs({ action: actionFilter, entity_type: entityFilter });

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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

  const actionIcons: Record<string, JSX.Element> = { create: <AddIcon sx={{ height: 16, width: 16, color: 'success.main' }} />, update: <EditIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />, delete: <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />, login: <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} /> };
  const actionColors: Record<string, string> = { create: "bg-green-100 text-green-800", update: "bg-blue-100 text-blue-800", delete: "bg-red-100 text-red-800", login: "bg-purple-100 text-purple-800", logout: "bg-gray-100 text-gray-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Audit Logs" description="View system activity logs" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Events</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedLogs.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Creates</CardTitle>
            <AddIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedLogs.filter(l => l.action === "create").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Updates</CardTitle>
            <EditIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{typedLogs.filter(l => l.action === "update").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Deletes</CardTitle>
            <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedLogs.filter(l => l.action === "delete").length}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Label htmlFor="action-filter">Action</Label>
          <Select value={actionFilter || "all"} onValueChange={(v) => setActionFilter(v === "all" ? undefined : v)}>
            <SelectTrigger id="action-filter" aria-label="Filter by action" sx={{ width: '150px' }}><SelectValue placeholder="All actions" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Actions</SelectItem>{actions.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
          </Select>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Label htmlFor="entity-filter">Entity Type</Label>
          <Select value={entityFilter || "all"} onValueChange={(v) => setEntityFilter(v === "all" ? undefined : v)}>
            <SelectTrigger id="entity-filter" aria-label="Filter by entity type" sx={{ width: '180px' }}><SelectValue placeholder="All entities" /></SelectTrigger>
            <SelectContent><SelectItem value="all">All Entities</SelectItem>{entities.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
          </Select>
        </Box>
      </Box>

      <Card>
        <CardHeader><CardTitle>Activity Log</CardTitle><CardDescription>{typedLogs.length} events (max 100)</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Timestamp</TableHead><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>User</TableHead><TableHead>IP Address</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{format(new Date(log.created_at), "MMM d, yyyy HH:mm:ss")}</TableCell>
                    <TableCell><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{actionIcons[log.action] || <HistoryIcon sx={{ height: 16, width: 16 }} />}<Badge className={actionColors[log.action] || ""}>{log.action}</Badge></Box></TableCell>
                    <TableCell><Box component="span" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{log.entity_type}</Box>{log.entity_id && <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary', ml: 0.5 }}>({log.entity_id.slice(0, 8)}...)</Box>}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{log.user_id?.slice(0, 8)}...</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{log.ip_address || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HistoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No audit logs</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
