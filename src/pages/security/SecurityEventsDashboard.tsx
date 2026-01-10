/**
 * Security Events Dashboard
 * View and manage security audit events
 */

import SecurityIcon from "@mui/icons-material/Security";
import { ErrorState } from "@/components/shared/ErrorState";
import WarningIcon from "@mui/icons-material/Warning";
import ErrorIcon from "@mui/icons-material/Error";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSecurityEvents } from "@/hooks/useSecurityEvents";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface SecurityEvent { id: string; event_type: string; severity?: string; description: string; ip_address?: string; resolved?: boolean; created_at: string }

export default function SecurityEventsDashboard() {
  const { t } = useTranslation('pages');
  const { events, isLoading, resolveEvent, error } = useSecurityEvents();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedEvents = (events || []) as SecurityEvent[];
  const unresolvedEvents = typedEvents.filter(e => !e.resolved);
  const criticalEvents = typedEvents.filter(e => e.severity === "critical");
  const warningEvents = typedEvents.filter(e => e.severity === "warning");

  const severityColors: Record<string, string> = { critical: "bg-red-100 text-red-800", warning: "bg-orange-100 text-orange-800", info: "bg-blue-100 text-blue-800" };
  const severityIcons: Record<string, React.ReactNode> = { critical: <ErrorIcon className="h-4 w-4 text-red-500" />, warning: <WarningIcon className="h-4 w-4 text-orange-500" />, info: <SecurityIcon className="h-4 w-4 text-blue-500" /> };

  return (
    <div className="space-y-6">
      <PageHeader title="Security Events" description="View security audit events" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <SecurityIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unresolved</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{unresolvedEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical</CardTitle>
            <ErrorIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{criticalEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Warnings</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{warningEvents.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Security Events</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
        <CardContent>
          {typedEvents.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Severity</TableHead><TableHead className="text-center">IP</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEvents.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{format(new Date(e.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell className="font-medium">{e.event_type}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{e.description}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        {severityIcons[e.severity || "info"]}
                        <Badge className={severityColors[e.severity || "info"] || ""}>{e.severity || "info"}</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-xs">{e.ip_address || "-"}</TableCell>
                    <TableCell className="text-center">
                      {!e.resolved && <Button size="sm" variant="outline" onClick={() => resolveEvent(e.id)}><CheckCircleIcon className="h-4 w-4 mr-1" /> Resolve</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><CheckCircleIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No security events</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
