import { useState } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { DateRange } from "react-day-picker";
import { getConfig } from "@/lib/config";
import { downloadBlob } from "@/lib/utils/download";

export function AuditLogViewer() {
  const { profile } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [entityType, setEntityType] = useState<string>("all");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>();

  const { data: logs, isLoading } = useQuery({
    queryKey: [
      "audit-logs",
      profile?.tenant_id,
      searchTerm,
      entityType,
      actionFilter,
      dateRange,
    ],
    queryFn: async () => {
      const config = getConfig();
      let query = supabase
        .from("activities")
        .select(
          `
          id,
          tenant_id,
          user_id,
          entity_type,
          entity_id,
          action,
          metadata,
          created_at
        `
        )
        .eq("tenant_id", profile?.tenant_id || "")
        .order("created_at", { ascending: false });

      if (entityType !== "all") {
        query = query.eq("entity_type", entityType);
      }

      if (actionFilter !== "all") {
        query = query.eq("action", actionFilter);
      }

      if (dateRange?.from) {
        query = query.gte("created_at", dateRange.from.toISOString());
      }

      if (dateRange?.to) {
        query = query.lte("created_at", dateRange.to.toISOString());
      }

      // Apply pagination limit
      query = query.range(0, config.database.queryLimit - 1);

      const { data, error } = await query;
      if (error) throw error;

      interface Activity {
        id: string;
        action: string;
        entity_type: string;
        entity_id: string;
        created_at: string;
        user_id: string;
        metadata: unknown;
      }

      return (data || []) as Activity[];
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
      [
        "Timestamp",
        "User ID",
        "Action",
        "Entity Type",
        "Entity ID",
        "Metadata",
      ],
      ...filteredLogs.map((log) => [
        format(new Date(log.created_at), "PPpp"),
        log.user_id || "System",
        log.action,
        log.entity_type,
        log.entity_id || "",
        JSON.stringify(log.metadata || {}),
      ]),
    ]
      .map((row) => row.join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    downloadBlob(blob, `audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`);
  };

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case "create":
      case "insert":
        return "default";
      case "update":
      case "edit":
        return "secondary";
      case "delete":
      case "remove":
        return "destructive";
      default:
        return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit Log</CardTitle>
        <CardDescription>
          View and filter all system activities and changes
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="grid gap-4 md:grid-cols-4">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select value={entityType} onValueChange={setEntityType}>
            <SelectTrigger>
              <SelectValue placeholder="Entity Type" />
            </SelectTrigger>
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
            <SelectTrigger>
              <SelectValue placeholder="Action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="create">Create</SelectItem>
              <SelectItem value="update">Update</SelectItem>
              <SelectItem value="delete">Delete</SelectItem>
            </SelectContent>
          </Select>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="justify-start text-left font-normal"
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateRange?.from ? (
                  dateRange.to ? (
                    <>
                      {format(dateRange.from, "LLL dd")} -{" "}
                      {format(dateRange.to, "LLL dd")}
                    </>
                  ) : (
                    format(dateRange.from, "LLL dd, yyyy")
                  )
                ) : (
                  <span>Pick a date range</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={dateRange?.from}
                selected={dateRange}
                onSelect={setDateRange}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {filteredLogs?.length || 0} entries found
          </p>
          <Button variant="outline" size="sm" onClick={exportLogs}>
            <DownloadIcon className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Log Entries */}
        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading logs...
            </div>
          ) : filteredLogs && filteredLogs.length > 0 ? (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={getActionColor(log.action)}>
                      {log.action}
                    </Badge>
                    <span className="text-sm font-medium">
                      {log.entity_type}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    User: {log.user_id || "System"} •{" "}
                    {format(new Date(log.created_at), "PPpp")}
                  </p>
                  {log.metadata !== undefined && log.metadata !== null && (
                    <details className="text-xs text-muted-foreground">
                      <summary className="cursor-pointer hover:text-foreground">
                        View metadata
                      </summary>
                      <pre className="mt-2 p-2 bg-muted rounded text-xs overflow-x-auto">
                        {String(JSON.stringify(log.metadata, null, 2))}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              No audit logs found
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
