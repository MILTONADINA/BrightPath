/**
 * Custom Report Builder
 * Platform Admin - Create custom reports with drag-and-drop
 */

import { useState } from "react";
import { downloadCsv } from '@/lib/exports/portal-export';
import { downloadDayLabel } from "@/lib/utils/download";
import CircularProgress from "@mui/material/CircularProgress";

import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import DownloadIcon from "@mui/icons-material/Download";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { useQuery } from "@tanstack/react-query";
import { runCustomReport, type CustomReportResult } from "@/lib/api/platform/custom-reports";
import { fetchTenantsForDirectory } from "@/lib/api/platform/directory-and-reports";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useCustomReports, useCustomReportMutations } from "@/hooks/usePlatform";
import { fromReportDefinition, toReportDefinition, type BuilderReport } from "./custom-report-model";
import { ReportBuilderDialog } from "./ReportBuilderDialog";

import Box from "@mui/material/Box";

// The closed control-plane sources the server reads (FR-022).
const DATA_SOURCES = [
  { id: "tenants", name: "School registry", columns: ["name", "type", "status", "country_code", "created_at"] },
  { id: "subscription_invoices", name: "Subscription invoices", columns: ["invoice_number", "total_amount", "currency", "status", "due_date", "paid_at"] },
  { id: "plan_instances", name: "Subscriptions", columns: ["status", "billing_cycle", "started_at", "expires_at", "next_billing_date"] },
];

export default function CustomReportBuilder() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BuilderReport | null>(null);
  const [preview, setPreview] = useState<(CustomReportResult & { reportId: string }) | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [runFailed, setRunFailed] = useState(false);
  const previewData = preview?.rows ?? null;

  const { data: reports, isLoading, error, refetch } = useCustomReports();
  const { saveReport } = useCustomReportMutations();
  const schools = useQuery({
    queryKey: ['platform-custom-report-schools'],
    queryFn: fetchTenantsForDirectory,
    enabled: dialogOpen,
  });

  const runReport = async (reportId: string, cursor?: string) => {
    setPreviewLoading(true);
    setRunFailed(false);
    try {
      setPreview({ ...(await runCustomReport(reportId, cursor)), reportId });
    } catch {
      setPreview(null);
      setRunFailed(true);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleNew = () => {
    saveReport.reset();
    setEditing({
      id: `report-${Date.now()}`,
      name: "",
      description: "",
      data_source: "tenants",
      intent_id: crypto.randomUUID(),
      columns: [],
      filters: [],
      created_at: new Date().toISOString(),
    });
    setDialogOpen(true);
  };

  // A changed draft is a new intent: the server refuses one key with two contents.
  const changeDraft = (next: BuilderReport) => setEditing({ ...next, intent_id: crypto.randomUUID() });

  const exportPreview = () => {
    if (!previewData || previewData.length === 0) return;

    const headers = Object.keys(previewData[0]);
    const rows = previewData.map((row) => headers.map((h) => row[h]));
    // Preserve local cell types; serialized text is reserved for exact server artifacts.
    downloadCsv([headers, ...rows], `report-${downloadDayLabel()}.csv`, { lineEnding: '\n' });
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} aria-label="Loading custom reports" />
        </Box>
      </DashboardLayout>
    );
  }

  // Feature 52 FR-021: a refusal is not a load failure and cannot be retried away.
  if (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    const refused = status === 401 || status === 403;
    return (
      <DashboardLayout>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Custom Reports</Box>
        {refused ? (
          <Alert severity="warning">
            <AlertTitle>{status === 401 ? 'You are not signed in' : 'You do not have access'}</AlertTitle>
            {status === 401
              ? 'Sign in again to see custom reports.'
              : 'Your account may not view custom reports.'}
          </Alert>
        ) : (
          <Alert severity="error" action={<Button size="sm" onClick={() => { void refetch(); }}>Retry</Button>}>
            <AlertTitle>Failed to load</AlertTitle>
            Custom report definitions could not be loaded.
          </Alert>
        )}
      </DashboardLayout>
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Custom Reports</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Build and run custom reports
            </Box>
          </div>
          <Button onClick={handleNew}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Report
          </Button>
        </Box>

        {runFailed && <Alert severity="error">Could not run the report. Try again.</Alert>}

        {/* Saved Reports */}
        <Card>
          <CardHeader>
            <CardTitle>Saved Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Data Source</TableHead>
                  <TableHead>Columns</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports?.map(fromReportDefinition).map((report) => (
                  <TableRow key={report.id}>
                    <TableCell>
                      <div>
                        <Box sx={{ fontWeight: 500 }}>{report.name}</Box>
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{report.description}</Box>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{report.data_source}</Badge>
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{report.columns.length} columns</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button size="sm" disabled={previewLoading} sx={{ minHeight: 48 }} onClick={() => { void runReport(report.id); /* runReport catches its own errors */ }}>
                        <PlayArrowIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Run
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Preview Results */}
        {preview && previewData && (
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle>Report Results ({previewData.length} rows on this page)</CardTitle>
                <Button size="sm" onClick={exportPreview}>
                  <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Export CSV
                </Button>
              </Box>
            </CardHeader>
            <CardContent>
              {preview.next_cursor && (
                <Button size="sm" disabled={previewLoading} sx={{ minHeight: 48 }} onClick={() => { void runReport(preview.reportId, preview.next_cursor ?? undefined); }}>
                  Next page
                </Button>
              )}
              {previewLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>
              ) : previewData.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {preview.columns.map((col) => (
                          <TableHead key={col}>{col}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                        {previewData.map((row, i) => (
                          <TableRow key={i}>
                            {preview.columns.map((col) => (
                              <TableCell key={col} sx={{ fontSize: '0.875rem' }}>{row[col] ?? ""}</TableCell>
                            ))}
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </Box>
              ) : (
                <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary' }}>No data found</Box>
              )}
            </CardContent>
          </Card>
        )}

        {/* Report Builder Dialog */}
        <ReportBuilderDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          editing={editing}
          onEditingChange={changeDraft}
          onSave={(report) => saveReport.mutate(toReportDefinition(report), { onSuccess: () => setDialogOpen(false) })}
          dataSources={DATA_SOURCES}
          schools={schools.data}
          saving={saveReport.isPending}
          problem={
            saveReport.isError ? "Could not save the report. Try again."
              : schools.isError ? "Could not load the schools. Try again." : null
          }
        />
      </Box>
    </DashboardLayout>
  );
}
