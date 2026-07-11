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

import Box from "@mui/material/Box";
// Severity vocabulary matches the backend security-events enum: low/medium/high/critical.
const severityIcons: Record<string, React.ElementType> = {
  low: InfoIcon,
  medium: WarningIcon,
  high: WarningIcon,
  critical: ErrorIcon,
};

const severityColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  low: "success",
  medium: "warning",
  high: "warning",
  critical: "destructive",
};

type Severity = "low" | "medium" | "high" | "critical";

export default function SecurityEvents() {
  const [severityFilter, setSeverityFilter] = useState<Severity | undefined>(undefined);
  const [activeTab, setActiveTab] = useState("all");

  // Severity is filtered client-side below; only the resolved tab affects the query.
  const { events, isLoading, error, resolveEvent } = useSecurityEvents({
    resolved: activeTab === "resolved" ? true : activeTab === "unresolved" ? false : undefined,
  });

  const stats = {
    total: events?.length || 0,
    critical: events?.filter((e) => e.severity === "critical" && !e.resolved).length || 0,
    warning:
      events?.filter((e) => (e.severity === "medium" || e.severity === "high") && !e.resolved)
        .length || 0,
    resolved: events?.filter((e) => e.resolved).length || 0,
  };

  // The list endpoint returns all recent events; severity/tab filtering is applied here.
  const filteredEvents = (events || []).filter((e) => {
    if (severityFilter && e.severity !== severityFilter) return false;
    if (activeTab === "resolved" && !e.resolved) return false;
    if (activeTab === "unresolved" && e.resolved) return false;
    return true;
  });

  const handleResolve = (id: string) => {
    resolveEvent(id);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Security Events"
        description="Monitor and manage security events and incidents"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Events</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: 4, borderLeftColor: 'error.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>Critical</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats.critical}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: 4, borderLeftColor: 'warning.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Warnings</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.warning}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: 4, borderLeftColor: 'success.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Resolved</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.resolved}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Select
          value={severityFilter || "all"}
          onValueChange={(value) =>
            setSeverityFilter(value === "all" ? undefined : (value as Severity))
          }
        >
          <SelectTrigger sx={{ width: '180px' }}>
            <SelectValue placeholder="All Severities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severities</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
      </Box>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unresolved">
            Unresolved
            {stats.critical + stats.warning > 0 && (
              <Badge variant="destructive" sx={{ ml: 1 }}>
                {stats.critical + stats.warning}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} sx={{ mt: 2 }}>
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
              {filteredEvents.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Severity</TableHead>
                      <TableHead>Event Type</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>IP Address</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEvents.map((event) => {
                      const SeverityIcon = severityIcons[event.severity] || InfoIcon;
                      return (
                        <TableRow key={event.id}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <SeverityIcon
                                sx={{
                                  fontSize: 16,
                                  color:
                                    event.severity === "critical"
                                      ? "error.main"
                                      : event.severity === "medium" || event.severity === "high"
                                      ? "warning.main"
                                      : "success.main",
                                }}
                              />
                              <Badge variant={severityColors[event.severity]}>
                                {event.severity}
                              </Badge>
                            </Box>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 500 }}>{event.event_type}</TableCell>
                          <TableCell sx={{ maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {event.description}
                          </TableCell>
                          <TableCell sx={{ color: 'text.secondary' }}>
                            {event.ip_address || "-"}
                          </TableCell>
                          <TableCell>
                            <span title={format(new Date(event.created_at), "PPpp")}>
                              {formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}
                            </span>
                          </TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>
                            {event.resolved ? (
                              <Badge variant="outline" sx={{ color: 'success.main' }}>
                                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                Resolved
                              </Badge>
                            ) : (
                              <Badge variant="destructive">Open</Badge>
                            )}
                          </TableCell>
                          <TableCell sx={{ textAlign: 'right' }}>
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
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <SecurityIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
                  <p>No security events found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
