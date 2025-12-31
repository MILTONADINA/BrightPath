import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SecurityIcon from "@mui/icons-material/Security";
import {
  useImpersonationAudit,
  useImpersonationStats,
  useEndImpersonation,
} from "@/hooks/useImpersonationAudit";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format, formatDistanceToNow } from "date-fns";

export default function ImpersonationAuditPage() {
  const [period, setPeriod] = useState<"7d" | "30d" | "90d">("30d");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "completed"
  >("all");
  const [searchTerm, setSearchTerm] = useState("");

  const { data: logs, isLoading: logsLoading } = useImpersonationAudit({
    isActive:
      statusFilter === "active"
        ? true
        : statusFilter === "completed"
        ? false
        : undefined,
    limit: 100,
  });
  const { data: stats } = useImpersonationStats(period);
  const endImpersonation = useEndImpersonation();

  const filteredLogs = logs?.filter((log) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      log.impersonator?.email?.toLowerCase().includes(search) ||
      log.impersonated?.email?.toLowerCase().includes(search) ||
      log.reason?.toLowerCase().includes(search)
    );
  });

  const handleEndSession = (logId: string) => {
    if (confirm("Are you sure you want to end this impersonation session?")) {
      endImpersonation.mutate(logId);
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Impersonation Audit</h1>
          <p className="text-muted-foreground">
            Monitor and review admin impersonation sessions for security
            compliance
          </p>
        </div>
        <Select
          value={period}
          onValueChange={(v) => setPeriod(v as typeof period)}
        >
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Total Sessions
            </CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.totalSessions || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Now</CardTitle>
            <ErrorIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {stats?.activeSessions || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Unique Admins</CardTitle>
            <SecurityIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.uniqueImpersonators || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Avg Duration</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.averageDuration || 0} min
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Session Logs</CardTitle>
          <CardDescription>
            Complete history of impersonation sessions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-4">
            <Input
              placeholder="Search by email or reason..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="max-w-sm"
            />
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sessions</SelectItem>
                <SelectItem value="active">Active Only</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {logsLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admin</TableHead>
                  <TableHead>Impersonated User</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs?.map((log) => {
                  const isActive = !log.ended_at;
                  const duration = log.ended_at
                    ? Math.round(
                        (new Date(log.ended_at).getTime() -
                          new Date(log.started_at).getTime()) /
                          60000
                      )
                    : null;

                  return (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <PersonIcon className="h-4 w-4" />
                          <div>
                            <div className="font-medium">
                              {log.impersonator?.first_name}{" "}
                              {log.impersonator?.last_name}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {log.impersonator?.email}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {log.impersonated?.first_name}{" "}
                            {log.impersonated?.last_name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {log.impersonated?.role} • {log.impersonated?.email}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">
                        {log.reason || "-"}
                      </TableCell>
                      <TableCell>
                        <div>
                          {format(new Date(log.started_at), "MMM d, HH:mm")}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(log.started_at), {
                            addSuffix: true,
                          })}
                        </div>
                      </TableCell>
                      <TableCell>
                        {duration ? `${duration} min` : "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={isActive ? "destructive" : "secondary"}>
                          {isActive ? "Active" : "Completed"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {isActive && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEndSession(log.id)}
                            disabled={endImpersonation.isPending}
                          >
                            <CancelIcon className="h-4 w-4 mr-1" />
                            End
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filteredLogs?.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No impersonation sessions found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
