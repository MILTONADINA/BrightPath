import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function AuditLogs() {
  const { data: logs, isLoading } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, tenant_id, user_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent, metadata, created_at")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <FileText className="h-8 w-8" />
          Audit Logs
        </h1>
        <p className="text-muted-foreground">Complete history of system actions and changes</p>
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
                <TableHead>Entity Type</TableHead>
                <TableHead>User</TableHead>
                <TableHead>IP Address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">Loading...</TableCell>
                </TableRow>
              ) : logs?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">No audit logs found</TableCell>
                </TableRow>
              ) : (
                logs?.map((log: unknown) => {
                  if (!log || typeof log !== "object") return null;
                  const logEntry = log as {
                    id?: string;
                    created_at?: string;
                    action?: string;
                    entity_type?: string;
                    user_id?: string;
                    ip_address?: string;
                  };
                  return (
                    <TableRow key={logEntry.id || Math.random()}>
                      <TableCell className="font-mono text-sm">
                        {logEntry.created_at
                          ? new Date(logEntry.created_at).toLocaleString()
                          : "N/A"}
                      </TableCell>
                      <TableCell>
                        <Badge>{logEntry.action || "N/A"}</Badge>
                      </TableCell>
                      <TableCell>{logEntry.entity_type || "N/A"}</TableCell>
                      <TableCell>{logEntry.user_id || "System"}</TableCell>
                      <TableCell className="font-mono text-sm">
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
    </div>
  );
}
