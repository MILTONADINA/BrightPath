import { useQuery } from "@tanstack/react-query";
import DescriptionIcon from "@mui/icons-material/Description";
import { backendApi } from "@/lib/api/backendApi";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

/**
 * Actual shape returned by GET /security/audit-logs — rows from the
 * security_audit_events table (event_type/severity/description), NOT the
 * audit_logs table (action/entity_type). Kept local so the shared
 * AuditLogEntry type used by the platform audit pages is untouched.
 */
interface SecurityAuditEvent {
  id: string;
  event_type: string;
  severity: string | null;
  description: string | null;
  user_id?: string | null;
  ip_address?: string | null;
  created_at?: string | null;
}

export default function AuditLogs() {
  const { data: logs, isLoading, error, refetch } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () => {
      const { data } = await backendApi.get<SecurityAuditEvent[]>("/security/audit-logs", {
        params: { limit: 100 },
      });
      return data || [];
    },
  });

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <DescriptionIcon sx={{ height: 32, width: 32 }} />
          Audit Logs
        </Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Complete history of system actions and changes</Box>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Comprehensive audit trail of all system operations</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>User</TableHead>
                <TableHead>IP Address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center' }}>Loading...</TableCell>
                </TableRow>
              ) : error ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center', color: 'error.main' }}>
                    Couldn't load audit logs. {(error as Error)?.message || "Please try again."}{" "}
                    <Box component="button" type="button" onClick={() => refetch()} sx={{ ml: 1, color: 'primary.main', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer' }}>
                      Retry
                    </Box>
                  </TableCell>
                </TableRow>
              ) : logs?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center' }}>No audit logs found</TableCell>
                </TableRow>
              ) : (
                logs?.map((log) => {
                  if (!log || typeof log !== "object") return null;
                  const logEntry = log as SecurityAuditEvent;
                  return (
                    <TableRow key={logEntry.id || Math.random()}>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {logEntry.created_at
                          ? new Date(logEntry.created_at).toLocaleString()
                          : "N/A"}
                      </TableCell>
                      <TableCell>
                        <Badge>{logEntry.event_type || "N/A"}</Badge>
                      </TableCell>
                      <TableCell>{logEntry.severity || "N/A"}</TableCell>
                      <TableCell>{logEntry.description || "N/A"}</TableCell>
                      <TableCell>{logEntry.user_id || "System"}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {logEntry.ip_address || "N/A"}
                      </TableCell>
                    </TableRow>
                  );
                }).filter(Boolean)
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Box>
  );
}
