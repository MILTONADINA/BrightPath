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
import DeleteIcon from "@mui/icons-material/Delete";
import { IconButton, Tooltip } from "@mui/material";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { runCustomReport } from "@/lib/api/platform";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { format } from "date-fns";
import { useCustomReports, useCustomReportMutations } from "@/hooks/usePlatform";
import { fromReportDefinition, toReportDefinition, toRunParameters, type BuilderReport } from "./custom-report-model";
import { ReportBuilderDialog } from "./ReportBuilderDialog";

import Box from "@mui/material/Box";

const DATA_SOURCES = [
  { id: "tenants", name: "Tenants", columns: ["id", "name", "status", "institution_level", "country_code", "created_at"] },
  { id: "students", name: "Students", columns: ["id", "first_name", "last_name", "grade_level", "tenant_id", "created_at"] },
  { id: "staff", name: "Staff", columns: ["id", "first_name", "last_name", "role", "department", "tenant_id", "created_at"] },
  { id: "subscription_invoices", name: "Invoices", columns: ["id", "tenant_id", "amount", "status", "due_date", "paid_at"] },
  { id: "plan_instances", name: "Subscriptions", columns: ["id", "tenant_id", "status", "start_date", "end_date"] },
];

export default function CustomReportBuilder() {

  const { toast, } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BuilderReport | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, unknown>[] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // The custom_reports table + its save/run/delete endpoints are not built yet
  // (the backing migration is owner-gated/BLOCKED). GET /platform/custom-reports
  // intentionally returns []; the write/run routes would 404. Guard the Save +
  // Run + Delete controls so they cannot fire those 404s, mirroring the
  // LMS-forums coming-soon pattern.
  const reportsUnavailable = true;

  // Use hook instead of inline query
  const { data: reports, isLoading, error, refetch } = useCustomReports();
  const { saveReport, deleteReport } = useCustomReportMutations();

  // Save report
  const saveMutation = saveReport;

  // Delete report
  const deleteMutation = deleteReport;

  // Run report
  const runReport = async (report: BuilderReport) => {
    setPreviewLoading(true);
    try {
      const result = await runCustomReport(report.id, toRunParameters(report));
      setPreviewData(result?.rows ?? []);

      // Update last_run_at
      const updated = { ...report, last_run_at: new Date().toISOString() };
      saveMutation.mutate(toReportDefinition(updated));
    } catch {
      toast({ title: "Error running report", variant: "destructive" });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleNew = () => {
    setEditing({
      id: `report-${Date.now()}`,
      name: "",
      description: "",
      data_source: "tenants",
      columns: [],
      filters: [],
      created_at: new Date().toISOString(),
    });
    setDialogOpen(true);
  };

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
          <Button onClick={handleNew} disabled={reportsUnavailable}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Report
          </Button>
        </Box>

        <Alert severity="info">
          <AlertTitle>Coming soon</AlertTitle>
          Custom report building is not yet available. Creating, running, and
          deleting reports will be enabled in an upcoming release.
        </Alert>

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
                  <TableHead>Last Run</TableHead>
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
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {report.last_run_at ? format(new Date(report.last_run_at), "MMM d, yyyy") : "Never"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button size="sm" onClick={() => { void runReport(report); /* runReport catches its own errors */ }} disabled={reportsUnavailable}>
                          <PlayArrowIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Run
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { setEditing(report); setDialogOpen(true); }} disabled={reportsUnavailable}>
                          Edit
                        </Button>
                        <Tooltip title="Delete Report">
                          <IconButton
                            aria-label="Delete"
                            size="small"
                            onClick={() => deleteMutation.mutate(report.id)}
                            disabled={reportsUnavailable}
                            sx={{ color: 'error.main' }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Preview Results */}
        {previewData && (
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle>Report Results ({previewData.length} rows)</CardTitle>
                <Button size="sm" onClick={exportPreview}>
                  <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Export CSV
                </Button>
              </Box>
            </CardHeader>
            <CardContent>
              {previewLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>
              ) : previewData.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {Object.keys(previewData[0]).map((col) => (
                          <TableHead key={col}>{col}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                        {previewData.slice(0, 20).map((row, i) => (
                          <TableRow key={String(row['id'] || i)}>
                          {Object.values(row).map((val, j) => (
                            <TableCell key={j} sx={{ fontSize: '0.875rem' }}>
                              {typeof val === "object" ? JSON.stringify(val) : String(val ?? "")}
                            </TableCell>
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
          onEditingChange={setEditing}
          onSave={(report) => saveMutation.mutate(toReportDefinition(report))}
          dataSources={DATA_SOURCES}
        />
      </Box>
    </DashboardLayout>
  );
}
