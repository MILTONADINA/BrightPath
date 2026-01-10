/**
 * Error Logs Dashboard
 * View and manage system error logs
 */

import ErrorIcon from "@mui/icons-material/Error";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import BugReportIcon from "@mui/icons-material/BugReport";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useErrorLogs } from "@/hooks/useErrorLogs";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface ErrorLog { id: string; error_type: string; severity?: string; message: string; resolved?: boolean; created_at: string }

export default function ErrorLogsDashboard() {
  const { t } = useTranslation('pages');
  const { errors, isLoading, resolveError } = useErrorLogs();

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
  const typedErrors = (errors || []) as ErrorLog[];
  const unresolved = typedErrors.filter(e => !e.resolved);
  const critical = typedErrors.filter(e => e.severity === "critical");
  const high = typedErrors.filter(e => e.severity === "high");

  const severityColors: Record<string, string> = { critical: "bg-red-100 text-red-800", high: "bg-orange-100 text-orange-800", medium: "bg-yellow-100 text-yellow-800", low: "bg-blue-100 text-blue-800" };
  const severityIcons: Record<string, React.ReactNode> = { critical: <ErrorIcon className="h-4 w-4 text-red-500" />, high: <WarningIcon className="h-4 w-4 text-orange-500" />, medium: <BugReportIcon className="h-4 w-4 text-yellow-500" />, low: <BugReportIcon className="h-4 w-4 text-blue-500" /> };

  return (
    <div className="space-y-6">
      <PageHeader title="Error Logs" description="View and manage system errors" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Errors</CardTitle>
            <BugReportIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedErrors.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unresolved</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{unresolved.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical</CardTitle>
            <ErrorIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{critical.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{high.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Error Logs</CardTitle><CardDescription>{typedErrors.length} errors</CardDescription></CardHeader>
        <CardContent>
          {typedErrors.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Message</TableHead><TableHead className="text-center">Severity</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedErrors.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{format(new Date(e.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell className="font-medium">{e.error_type}</TableCell>
                    <TableCell className="max-w-[250px] truncate">{e.message}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        {severityIcons[e.severity || "low"]}
                        <Badge className={severityColors[e.severity || "low"] || ""}>{e.severity || "low"}</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-center"><Badge className={e.resolved ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>{e.resolved ? "Resolved" : "Open"}</Badge></TableCell>
                    <TableCell className="text-center">
                      {!e.resolved && <Button size="sm" variant="outline" onClick={() => resolveError(e.id)} aria-label="Resolve error"><CheckCircleIcon className="h-4 w-4 mr-1" /> Resolve</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><CheckCircleIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No errors</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
