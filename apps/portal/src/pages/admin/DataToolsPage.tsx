/**
 * Data Tools Page
 * Import data and run health checks
 */

import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import HealthAndSafetyIcon from "@mui/icons-material/HealthAndSafety";
import HistoryIcon from "@mui/icons-material/History";

import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useImportHistory, useDataHealthChecks } from "@/hooks/useDataTools";

import { format } from "date-fns";

import Box from "@mui/material/Box";

interface ImportRecord { id: string; import_type?: string; file_name?: string; records_total?: number; records_success?: number; records_failed?: number; created_at?: string; status?: string }
interface HealthCheck { id: string; check_name?: string; status?: string; message?: string; severity?: string }

export default function DataToolsPage() {
  const { data: history, error: historyError, refetch: refetchHistory } = useImportHistory();
  const { data: checks, error: checksError, refetch: refetchChecks } = useDataHealthChecks();
  const typedHistory: ImportRecord[] = (history as ImportRecord[] | undefined) ?? [];
  const typedChecks: HealthCheck[] = (checks as HealthCheck[] | undefined) ?? [];

  const failedChecks = typedChecks.filter(c => c.status === "failed" || c.status === "error");
  const passedChecks = typedChecks.filter(c => c.status === "passed" || c.status === "ok");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { passed: "success", ok: "success", warning: "warning", failed: "destructive", error: "destructive" };

  // INV-TRUTH-001: a rejected health-check read cannot become zero checks,
  // zero passed checks, zero issues, or a genuine "No health checks" state.
  if (checksError) {
    return <ErrorState error={checksError} title="Failed to load health checks" retry={() => void refetchChecks()} />;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Data Tools" description="Import data and run health checks" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Imports</CardTitle>
            <CloudUploadIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{historyError ? 'Unavailable' : typedHistory.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Health Checks</CardTitle>
            <HealthAndSafetyIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedChecks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Passed</CardTitle>
            <HealthAndSafetyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{passedChecks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Issues</CardTitle>
            <HealthAndSafetyIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{failedChecks.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Health Checks</CardTitle><CardDescription>{typedChecks.length} checks</CardDescription></CardHeader>
        <CardContent>
          {typedChecks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Check</TableHead><TableHead>Message</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedChecks.map((c, i) => (
                  <TableRow key={c.id || i}>
                    <TableCell sx={{ fontWeight: 500 }}>{c.check_name || "-"}</TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{c.message || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[c.status || ""] || "outline"}>{c.status || "-"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><p>No health checks</p></Box>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import History</CardTitle>
          {/* INV-TRUTH-001: a rejected read cannot be summarized as zero imports. */}
          <CardDescription>{historyError ? 'Import history unavailable' : `${typedHistory.length} imports`}</CardDescription>
        </CardHeader>
        <CardContent>
          {/* INV-TRUTH-001: a rejected history read must precede honest-empty. */}
          {historyError ? (
            <ErrorState error={historyError} title="Failed to load import history" retry={() => void refetchHistory()} />
          ) : typedHistory.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>File</TableHead><TableHead sx={{ textAlign: 'right' }}>Records</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedHistory.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.created_at ? format(new Date(r.created_at), "MMM d, h:mm a") : "-"}</TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{r.import_type || "-"}</TableCell>
                    <TableCell sx={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.file_name || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>{r.records_success}/{r.records_total} <Box component="span" sx={{ color: 'error.main' }}>{r.records_failed ? `(${r.records_failed} failed)` : ""}</Box></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge sx={r.status === "completed" ? { bgcolor: 'success.light', color: 'success.dark' } : {}}>{r.status || "-"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><HistoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No import history</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
