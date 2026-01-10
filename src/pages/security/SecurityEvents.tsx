/**
 * Security Events Monitor
 * View and manage security events and incidents
 */

import { useState } from "react";
import SecurityIcon from "@mui/icons-material/Security";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSecurityEvents } from "@/hooks/useSecurityEvents";
import { format, formatDistanceToNow } from "date-fns";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
const severityIcons: Record<string, React.ElementType> = {
  info: InfoIcon,
  warning: WarningIcon,
  critical: ErrorIcon,
};

const severityColors: Record<string, string> = {
  info: "bg-blue-100 text-blue-800",
  warning: "bg-yellow-100 text-yellow-800",
  critical: "bg-red-100 text-red-800",
};

export default function SecurityEvents() {
  const { t } = useTranslation('pages');
  const [severityFilter, setSeverityFilter] = useState<"info" | "warning" | "critical" | undefined>(
    undefined
  );
  const [activeTab, setActiveTab] = useState("all");

  const { events, isLoading, resolveEvent } = useSecurityEvents({
    severity: severityFilter,
    resolved: activeTab === "resolved" ? true : activeTab === "unresolved" ? false : undefined,
  });

  const stats = {
    total: events?.length || 0,
    critical: events?.filter((e) => e.severity === "critical" && !e.resolved).length || 0,
    warning: events?.filter((e) => e.severity === "warning" && !e.resolved).length || 0,
    resolved: events?.filter((e) => e.resolved).length || 0,
  };

  const handleResolve = (id: string) => {
    resolveEvent(id);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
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
  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Events"
        description="Monitor and manage security events and incidents"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-600">Critical</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.critical}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-yellow-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-yellow-600">Warnings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.warning}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Resolved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.resolved}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <Select
          value={severityFilter || "all"}
          onValueChange={(value) =>
            setSeverityFilter(value === "all" ? undefined : (value as "info" | "warning" | "critical"))
          }
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Severities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severities</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="info">Info</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unresolved">
            Unresolved
            {stats.critical + stats.warning > 0 && (
              <Badge variant="destructive" className="ml-2">
                {stats.critical + stats.warning}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Security Events</CardTitle>
              <CardDescription>
                {activeTab === "unresolved"
                  ? "Events requiring attention"
                  : activeTab === "resolved"
                  ? "Previously resolved events"
                  : "All security events"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {events && events.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Severity</TableHead>
                      <TableHead>Event Type</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>IP Address</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {events.map((event) => {
                      const SeverityIcon = severityIcons[event.severity] || InfoIcon;
                      return (
                        <TableRow key={event.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <SeverityIcon
                                className={`h-4 w-4 ${
                                  event.severity === "critical"
                                    ? "text-red-500"
                                    : event.severity === "warning"
                                    ? "text-yellow-500"
                                    : "text-blue-500"
                                }`}
                              />
                              <Badge className={severityColors[event.severity]}>
                                {event.severity}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">{event.event_type}</TableCell>
                          <TableCell className="max-w-[250px] truncate">
                            {event.description}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {event.ip_address || "-"}
                          </TableCell>
                          <TableCell>
                            <span title={format(new Date(event.created_at), "PPpp")}>
                              {formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            {event.resolved ? (
                              <Badge variant="outline" className="text-green-600">
                                <CheckCircleIcon className="h-3 w-3 mr-1" />
                                Resolved
                              </Badge>
                            ) : (
                              <Badge variant="destructive">Open</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {!event.resolved && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleResolve(event.id)}
                              >
                                Resolve
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <SecurityIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p>No security events found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
