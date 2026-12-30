import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuditLogs } from "@/hooks/useAuditLogs";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function AuditLogViewer() {
  const [action, setAction] = useState<string>();
  const [entityType, setEntityType] = useState<string>();
  
  const { logs, isLoading, error } = useAuditLogs({ action, entity_type: entityType });

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <DescriptionIcon sx={{ height: 20, width: 20 }} />
          Audit Logs
        </CardTitle>
        <CardDescription>
          View all system activity and changes
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Select value={action} onValueChange={setAction}>
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue placeholder="Filter by action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="create">Create</SelectItem>
                <SelectItem value="update">Update</SelectItem>
                <SelectItem value="delete">Delete</SelectItem>
                <SelectItem value="login">Login</SelectItem>
                <SelectItem value="logout">Logout</SelectItem>
              </SelectContent>
            </Select>

            <Select value={entityType} onValueChange={setEntityType}>
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue placeholder="Filter by entity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="teacher">Teacher</SelectItem>
                <SelectItem value="grade">Grade</SelectItem>
                <SelectItem value="invoice">Invoice</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {error ? (
            <ErrorState error={error} title="Audit logs unavailable" />
          ) : isLoading ? (
            <div>Loading audit logs...</div>
          ) : !logs || logs.length === 0 ? (
            <Box component="p" sx={{ color: 'text.secondary' }}>No audit logs match these filters</Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {logs?.map((log) => (
                <Box key={log.id} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{log.action}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {log.entity_type} {log.entity_id && `• ${log.entity_id}`}
                      </Box>
                    </div>
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                    </Box>
                  </Box>
                  {log.ip_address && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      IP: {log.ip_address}
                    </Box>
                  )}
                </Box>
              ))}
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
