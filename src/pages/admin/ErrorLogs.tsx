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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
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
        title="Error Logs"
        description="Monitor and manage system error logs"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Errors</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: '4px solid', borderLeftColor: 'error.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>Critical</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats.critical}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: '4px solid', borderLeftColor: 'warning.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>High</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats.high}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: '4px solid', borderLeftColor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Unresolved</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.unresolved}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unresolved">
            Unresolved
            {stats.unresolved > 0 && (
              <Badge variant="destructive" sx={{ ml: 1 }}>
                {stats.unresolved}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} sx={{ mt: 2 }}>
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
                      <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredErrors.map((error) => {
                      const SeverityIcon = severityIcons[error.severity] || InfoIcon;
                      return (
                        <TableRow key={error.id}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <SeverityIcon
                                sx={{ height: 16, width: 16, color: error.severity === "critical" ? 'error.main' : error.severity === "high" ? 'warning.main' : error.severity === "medium" ? 'warning.light' : 'info.main' }}
                              />
                              <Badge className={severityColors[error.severity]}>
                                {error.severity}
                              </Badge>
                            </Box>
                          </TableCell>
                          <TableCell sx={{ fontWeight: 500 }}>{error.error_type}</TableCell>
                          <TableCell sx={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {error.message}
                          </TableCell>
                          <TableCell>
                            <span title={format(new Date(error.created_at), "PPpp")}>
                              {formatDistanceToNow(new Date(error.created_at), { addSuffix: true })}
                            </span>
                          </TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>
                            {error.resolved ? (
                              <Badge variant="outline" sx={{ color: 'success.main' }}>
                                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                Resolved
                              </Badge>
                            ) : (
                              <Badge variant="destructive">Open</Badge>
                            )}
                          </TableCell>
                          <TableCell sx={{ textAlign: 'right', display: 'flex', flexDirection: 'row', gap: 1 }}>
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
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <BugReportIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
                  <p>No error logs found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Error Details Dialog */}
      <Dialog open={!!selectedError} onOpenChange={() => setSelectedError(null)}>
        <DialogContent sx={{ maxWidth: { sm: '700px' } }}>
          <DialogHeader>
            <DialogTitle>Error Details</DialogTitle>
            <DialogDescription>
              {selectedError?.error_type} - {selectedError?.created_at && format(new Date(selectedError.created_at), "PPpp")}
            </DialogDescription>
          </DialogHeader>
          {selectedError && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Badge className={severityColors[selectedError.severity]}>
                  {selectedError.severity}
                </Badge>
                {selectedError.resolved ? (
                  <Badge variant="outline" sx={{ color: 'success.main' }}>Resolved</Badge>
                ) : (
                  <Badge variant="destructive">Open</Badge>
                )}
              </Box>

              <div>
                <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>Message</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{selectedError.message}</Box>
              </div>

              {selectedError.stack_trace && (
                <div>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>Stack Trace</Box>
                  <ScrollArea sx={{ height: '200px', width: '100%' }}>
                    <Box component="pre" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', p: 1.5, borderRadius: 1, overflowX: 'auto' }}>
                      {selectedError.stack_trace}
                    </Box>
                  </ScrollArea>
                </div>
              )}

              {selectedError.context && (
                <div>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>Context</Box>
                  <Box component="pre" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', p: 1.5, borderRadius: 1, overflowX: 'auto' }}>
                    {JSON.stringify(selectedError.context, null, 2)}
                  </Box>
                </div>
              )}
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
