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
import Box from "@mui/material/Box";

interface ErrorLog { id: string; error_type: string; severity?: string; message: string; resolved?: boolean; created_at: string }

export default function ErrorLogsDashboard() {
  const { t } = useTranslation('pages');
  const { errors, isLoading, resolveError } = useErrorLogs();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
  const severityIcons: Record<string, React.ReactNode> = { critical: <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />, high: <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />, medium: <BugReportIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />, low: <BugReportIcon sx={{ height: 16, width: 16, color: 'primary.main' }} /> };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Error Logs" description="View and manage system errors" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Errors</CardTitle>
            <BugReportIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedErrors.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unresolved</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{unresolved.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Critical</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{critical.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>High</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{high.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Error Logs</CardTitle><CardDescription>{typedErrors.length} errors</CardDescription></CardHeader>
        <CardContent>
          {typedErrors.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Message</TableHead><TableHead sx={{ textAlign: 'center' }}>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedErrors.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{format(new Date(e.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{e.error_type}</TableCell>
                    <TableCell sx={{ maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.message}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                        {severityIcons[e.severity || "low"]}
                        <Badge className={severityColors[e.severity || "low"] || ""}>{e.severity || "low"}</Badge>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge sx={e.resolved ? { bgcolor: 'success.light', color: 'success.dark' } : { bgcolor: 'error.light', color: 'error.dark' }}>{e.resolved ? "Resolved" : "Open"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {!e.resolved && <Button size="sm" variant="outline" onClick={() => resolveError(e.id)} aria-label="Resolve error"><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Resolve</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No errors</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
