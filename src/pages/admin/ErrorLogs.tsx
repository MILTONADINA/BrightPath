/**
 * Error Logs Monitor
 * View and manage system error logs
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import BugReportIcon from "@mui/icons-material/BugReport";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useErrorLogs } from "@/hooks/useErrorLogs";
import { format, formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

const severityIcons: Record<string, React.ElementType> = {
  low: InfoIcon,
  medium: WarningIcon,
  high: ErrorIcon,
  critical: BugReportIcon,
};

const severityColors: Record<string, string> = {
  low: "bg-blue-100 text-blue-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800",
};

export default function ErrorLogs() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("all");
  const [selectedError, setSelectedError] = useState<(typeof errors)[0] | null>(null);

  const { errors, isLoading, resolveError } = useErrorLogs();

  const filteredErrors = errors?.filter((error) => {
    if (activeTab === "unresolved") return !error.resolved;
    if (activeTab === "resolved") return error.resolved;
    return true;
  });

  const stats = {
    total: errors?.length || 0,
    critical: errors?.filter((e) => e.severity === "critical" && !e.resolved).length || 0,
    high: errors?.filter((e) => e.severity === "high" && !e.resolved).length || 0,
    unresolved: errors?.filter((e) => !e.resolved).length || 0,
  };

  const handleResolve = (id: string) => {
    resolveError(id);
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
        title="Error Logs"
        description="Monitor and manage system error logs"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Errors</CardTitle>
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
        <Card className="border-l-4 border-l-orange-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-orange-600">High</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{stats.high}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-yellow-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-yellow-600">Unresolved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.unresolved}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unresolved">
            Unresolved
            {stats.unresolved > 0 && (
              <Badge variant="destructive" className="ml-2">
                {stats.unresolved}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Error Logs</CardTitle>
              <CardDescription>System errors and exceptions</CardDescription>
            </CardHeader>
            <CardContent>
              {filteredErrors && filteredErrors.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Severity</TableHead>
                      <TableHead>Error Type</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredErrors.map((error) => {
                      const SeverityIcon = severityIcons[error.severity] || InfoIcon;
                      return (
                        <TableRow key={error.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <SeverityIcon
                                className={`h-4 w-4 ${
                                  error.severity === "critical"
                                    ? "text-red-500"
                                    : error.severity === "high"
                                    ? "text-orange-500"
                                    : error.severity === "medium"
                                    ? "text-yellow-500"
                                    : "text-blue-500"
                                }`}
                              />
                              <Badge className={severityColors[error.severity]}>
                                {error.severity}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium">{error.error_type}</TableCell>
                          <TableCell className="max-w-[300px] truncate">
                            {error.message}
                          </TableCell>
                          <TableCell>
                            <span title={format(new Date(error.created_at), "PPpp")}>
                              {formatDistanceToNow(new Date(error.created_at), { addSuffix: true })}
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            {error.resolved ? (
                              <Badge variant="outline" className="text-green-600">
                                <CheckCircleIcon className="h-3 w-3 mr-1" />
                                Resolved
                              </Badge>
                            ) : (
                              <Badge variant="destructive">Open</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedError(error)}
                              aria-label="View error details"
                            >
                              Details
                            </Button>
                            {!error.resolved && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleResolve(error.id)}
                                aria-label="Resolve error"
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
                  <BugReportIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p>No error logs found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Error Details Dialog */}
      <Dialog open={!!selectedError} onOpenChange={() => setSelectedError(null)}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Error Details</DialogTitle>
            <DialogDescription>
              {selectedError?.error_type} - {selectedError?.created_at && format(new Date(selectedError.created_at), "PPpp")}
            </DialogDescription>
          </DialogHeader>
          {selectedError && (
            <div className="space-y-4">
              <div className="flex gap-4">
                <Badge className={severityColors[selectedError.severity]}>
                  {selectedError.severity}
                </Badge>
                {selectedError.resolved ? (
                  <Badge variant="outline" className="text-green-600">Resolved</Badge>
                ) : (
                  <Badge variant="destructive">Open</Badge>
                )}
              </div>

              <div>
                <h4 className="font-medium mb-1">Message</h4>
                <p className="text-sm text-muted-foreground">{selectedError.message}</p>
              </div>

              {selectedError.stack_trace && (
                <div>
                  <h4 className="font-medium mb-1">Stack Trace</h4>
                  <ScrollArea className="h-[200px] w-full">
                    <pre className="text-xs bg-muted p-3 rounded overflow-x-auto">
                      {selectedError.stack_trace}
                    </pre>
                  </ScrollArea>
                </div>
              )}

              {selectedError.context && (
                <div>
                  <h4 className="font-medium mb-1">Context</h4>
                  <pre className="text-xs bg-muted p-3 rounded overflow-x-auto">
                    {JSON.stringify(selectedError.context, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
