import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DescriptionIcon from "@mui/icons-material/Description";
import FilterListIcon from "@mui/icons-material/FilterList";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { Box } from "@mui/material";

type AuditLog = {
  id: string;
  created_at: string;
  event_type: string;
  entity_type: string;
  entity_id?: string;
  description: string;
  user_id?: string;
};

export function AuditLogCard({ logs }: { logs: AuditLog[] }) {
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");

  const filteredLogs = logs.filter((log) => {
    if (eventFilter !== "all" && log.event_type !== eventFilter) return false;
    if (entityFilter !== "all" && log.entity_type !== entityFilter) return false;
    return true;
  });

  const eventTypes = Array.from(new Set(logs.map((log) => log.event_type)));
  const entityTypes = Array.from(new Set(logs.map((log) => log.entity_type)));

  const getEventBadgeVariant = (eventType: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (eventType) {
      case "created":
        return "default";
      case "updated":
        return "secondary";
      case "deleted":
        return "destructive";
      case "payment_received":
        return "default";
      default:
        return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Audit Log</CardTitle>
            <CardDescription>Track all billing-related activities</CardDescription>
          </Box>
          <DescriptionIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Select value={eventFilter} onValueChange={setEventFilter}>
              <SelectTrigger>
                <FilterListIcon sx={{ mr: 1, height: 16, width: 16 }} />
                <SelectValue placeholder="Event Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Events</SelectItem>
                {eventTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ flex: 1 }}>
            <Select value={entityFilter} onValueChange={setEntityFilter}>
              <SelectTrigger>
                <FilterListIcon sx={{ mr: 1, height: 16, width: 16 }} />
                <SelectValue placeholder="Entity Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Entities</SelectItem>
                {entityTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Button
            variant="outline"
            onClick={() => {
              setEventFilter("all");
              setEntityFilter("all");
            }}
          >
            Clear Filters
          </Button>
        </Box>

        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} sx={{ textAlign: 'center', color: 'text.secondary' }}>
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell sx={{ fontSize: '0.875rem' }}>
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getEventBadgeVariant(log.event_type)}>
                        {log.event_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{log.entity_type}</Badge>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 'md', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.description}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Box>

        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          Showing {filteredLogs.length} of {logs.length} entries
        </Box>
      </CardContent>
    </Card>
  );
}
