import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DownloadIcon from "@mui/icons-material/Download";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchActivities } from "@/lib/api/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { DateRange } from "react-day-picker";
import { getConfig } from "@/lib/config";
import { downloadBlob } from "@/lib/utils/download";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

export function AuditLogViewer() {
  const { profile } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [entityType, setEntityType] = useState<string>("all");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>();

  const { data: logs, isLoading } = useQuery({
    queryKey: ["audit-logs", profile?.tenant_id, searchTerm, entityType, actionFilter, dateRange],
    queryFn: async () => {
      const config = getConfig();
      return await fetchActivities({
        entityType: entityType !== "all" ? entityType : undefined,
        action: actionFilter !== "all" ? actionFilter : undefined,
        dateFrom: dateRange?.from?.toISOString(),
        dateTo: dateRange?.to?.toISOString(),
        limit: config.database.queryLimit,
      });
    },
    enabled: !!profile?.tenant_id,
  });

  const filteredLogs = logs?.filter((log) =>
    searchTerm
      ? log.user_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.entity_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.action?.toLowerCase().includes(searchTerm.toLowerCase())
      : true
  );

  const exportLogs = () => {
    if (!filteredLogs) return;
    const csv = [
      ["Timestamp", "User ID", "Action", "Entity Type", "Entity ID", "Metadata"],
      ...filteredLogs.map((log) => [
        format(new Date(log.created_at), "PPpp"), log.user_id || "System", log.action,
        log.entity_type, log.entity_id || "", JSON.stringify(log.metadata || {}),
      ]),
    ].map((row) => row.map(neutralizeSpreadsheetValue).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    downloadBlob(blob, `audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`);
  };

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case "create": case "insert": return "default";
      case "update": case "edit": return "secondary";
      case "delete": case "remove": return "destructive";
      default: return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Log</CardTitle>
        <CardDescription>View and filter all system activities and changes</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' } }}>
          <Box sx={{ position: 'relative' }}>
            <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input placeholder="Search logs..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 4.5 }} />
          </Box>
          <Select value={entityType} onValueChange={setEntityType}>
            <SelectTrigger><SelectValue placeholder="Entity Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="student">Student</SelectItem>
              <SelectItem value="grade">Grade</SelectItem>
              <SelectItem value="invoice">Invoice</SelectItem>
              <SelectItem value="payment">Payment</SelectItem>
              <SelectItem value="assessment">Assessment</SelectItem>
            </SelectContent>
          </Select>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger><SelectValue placeholder="Action" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="create">Create</SelectItem>
              <SelectItem value="update">Update</SelectItem>
              <SelectItem value="delete">Delete</SelectItem>
            </SelectContent>
          </Select>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" sx={{ justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400 }}>
                <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                {dateRange?.from ? (dateRange.to ? (<>{format(dateRange.from, "LLL dd")} - {format(dateRange.to, "LLL dd")}</>) : format(dateRange.from, "LLL dd, yyyy")) : (<span>Pick a date range</span>)}
              </Button>
            </PopoverTrigger>
            <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
              <Calendar initialFocus mode="range" defaultMonth={dateRange?.from} selected={dateRange} onSelect={setDateRange} numberOfMonths={2} />
            </PopoverContent>
          </Popover>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{filteredLogs?.length || 0} entries found</Box>
          {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button variant="outline" size="sm" onClick={exportLogs}>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />Export CSV
            </Button>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 600, overflowY: 'auto' }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Loading logs...</Box>
          ) : filteredLogs && filteredLogs.length > 0 ? (
            filteredLogs.map((log) => (
              <Box key={log.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'all 0.2s' }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Badge variant={getActionColor(log.action)}>{log.action}</Badge>
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{log.entity_type}</Box>
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    User: {log.user_id || "System"} - {format(new Date(log.created_at), "PPpp")}
                  </Box>
                  {log.metadata !== undefined && log.metadata !== null && (
                    <details sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      <summary sx={{ cursor: 'pointer', '&:hover': { color: 'text.primary' } }}>View metadata</summary>
                      <Box component="pre" sx={{ mt: 1, p: 1, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto' }}>
                        {String(JSON.stringify(log.metadata, null, 2))}
                      </Box>
                    </details>
                  )}
                </Box>
              </Box>
            ))
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No audit logs found</Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
