/**
 * Custom Report Builder
 * Platform Admin - Create custom reports with drag-and-drop
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import AssessmentIcon from "@mui/icons-material/Assessment";
import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SaveIcon from "@mui/icons-material/Save";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import { IconButton, Tooltip } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { runCustomReport } from "@/lib/api/platform";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { format } from "date-fns";
import { useCustomReports, useCustomReportMutations, type ReportDefinition } from "@/hooks/usePlatform";
import { useTranslation } from "react-i18next";

const DATA_SOURCES = [
  { id: "tenants", name: "Tenants", columns: ["id", "name", "status", "institution_level", "country_code", "created_at"] },
  { id: "students", name: "Students", columns: ["id", "first_name", "last_name", "grade_level", "tenant_id", "created_at"] },
  { id: "staff", name: "Staff", columns: ["id", "first_name", "last_name", "role", "department", "tenant_id", "created_at"] },
  { id: "subscription_invoices", name: "Invoices", columns: ["id", "tenant_id", "amount", "status", "due_date", "paid_at"] },
  { id: "plan_instances", name: "Subscriptions", columns: ["id", "tenant_id", "status", "start_date", "end_date"] },
];

export default function CustomReportBuilder() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ReportDefinition | null>(null);
  const [previewData, setPreviewData] = useState<Record<string, unknown>[] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Use hook instead of inline query
  const { data: reports, isLoading, error: reportsError } = useCustomReports();
  const { saveReport, deleteReport } = useCustomReportMutations();

  // Save report
  const saveMutation = saveReport;

  // Delete report
  const deleteMutation = deleteReport;

  // Run report
  const runReport = async (report: ReportDefinition) => {
    setPreviewLoading(true);
    try {
      const data = await runCustomReport({
        data_source: report.data_source as 'tenants' | 'students' | 'staff' | 'subscription_invoices' | 'plan_instances',
        columns: report.columns,
        filters: report.filters.map(f => ({ ...f, operator: f.operator as 'eq' })),
        sort_by: report.sort_by,
        sort_order: report.sort_order,
      });
      setPreviewData(data || []);

      // Update last_run_at
      const updated = { ...report, last_run_at: new Date().toISOString() };
      saveMutation.mutate(updated);
    } catch (error) {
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

  const getDataSourceColumns = (sourceId: string) => {
    return DATA_SOURCES.find(s => s.id === sourceId)?.columns || [];
  };

  const toggleColumn = (column: string) => {
    if (!editing) return;
    const columns = editing.columns.includes(column)
      ? editing.columns.filter(c => c !== column)
      : [...editing.columns, column];
    setEditing({ ...editing, columns });
  };

  const exportPreview = () => {
    if (!previewData || previewData.length === 0) return;

    const headers = Object.keys(previewData[0]);
    const csv = [
      headers.join(","),
      ...previewData.map(row => headers.map(h => `"${row[h as keyof typeof row] || ""}"`).join(","))
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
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
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Custom Reports</h1>
            <p className="text-muted-foreground">
              Build and run custom reports
            </p>
          </div>
          <Button onClick={handleNew}>
            <AddIcon className="h-4 w-4 mr-2" />
            New Report
          </Button>
        </div>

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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports?.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{report.name}</div>
                        <div className="text-xs text-muted-foreground">{report.description}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{report.data_source}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{report.columns.length} columns</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {report.last_run_at ? format(new Date(report.last_run_at), "MMM d, yyyy") : "Never"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => runReport(report)}>
                          <PlayArrowIcon className="h-4 w-4 mr-1" /> Run
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => { setEditing(report); setDialogOpen(true); }}>
                          Edit
                        </Button>
                        <Tooltip title="Delete Report">
                          <IconButton
                            size="small"
                            onClick={() => deleteMutation.mutate(report.id)}
                            className="text-destructive"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </div>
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
              <div className="flex items-center justify-between">
                <CardTitle>Report Results ({previewData.length} rows)</CardTitle>
                <Button size="sm" onClick={exportPreview}>
                  <DownloadIcon className="h-4 w-4 mr-1" /> Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {previewLoading ? (
                <div className="flex justify-center p-8"><CircularProgress /></div>
              ) : previewData.length > 0 ? (
                <div className="overflow-x-auto">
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
                            <TableCell key={j} className="text-sm">
                              {typeof val === "object" ? JSON.stringify(val) : String(val ?? "")}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="text-center text-muted-foreground">No data found</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Report Builder Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing?.id.startsWith("report-") ? "New" : "Edit"} Report</DialogTitle>
            </DialogHeader>
            {editing && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Report Name</Label>
                    <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Data Source</Label>
                    <Select value={editing.data_source} onValueChange={(v) => setEditing({ ...editing, data_source: v, columns: [] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {DATA_SOURCES.map((source) => (
                          <SelectItem key={source.id} value={source.id}>{source.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Input value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Columns</Label>
                  <div className="flex flex-wrap gap-2">
                    {getDataSourceColumns(editing.data_source).map((col) => (
                      <div key={col} className="flex items-center gap-1">
                        <Checkbox
                          checked={editing.columns.includes(col)}
                          onCheckedChange={() => toggleColumn(col)}
                          id={`col-${col}`}
                        />
                        <label htmlFor={`col-${col}`} className="text-sm">{col}</label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => editing && saveMutation.mutate(editing)}>
                <SaveIcon className="h-4 w-4 mr-1" /> Save Report
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
