/**
 * Data Tools
 * CSV templates, imports/exports, data health checks
 */

import React, { useState, useRef } from "react";
import RefreshIcon from "@mui/icons-material/Refresh";
import StorageIcon from "@mui/icons-material/Storage";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useImportHistory, useDataHealthChecks, useStaffImport, useStudentsImport } from "@/hooks/useDataTools";
import { ImportDetailsDialog } from "@/components/admin/ImportDetailsDialog";
import Box from "@mui/material/Box";
import { CsvTemplatesCard, BulkImportCard } from "./DataToolsTemplates";
import { StaffImportDialog, StudentsImportDialog, PlaceholderImportDialog } from "./DataToolsImportDialogs";

export default function DataTools() {
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importType, setImportType] = useState<string>("");
  const [selectedImportId, setSelectedImportId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const _fileInputRef = useRef<HTMLInputElement>(null);

  const {
    data: recentImports,
    isLoading: importsLoading,
    error: importsError,
    refetch: refetchImports,
    hasMore: hasMoreImports,
    loadMore: loadMoreImports,
    isFetchingNextPage: loadingMoreImports,
  } = useImportHistory();
  const { data: healthChecks, isLoading: healthLoading, error: healthError, refetch: refetchHealth } = useDataHealthChecks();
  const staffImportMutation = useStaffImport();
  const studentsImportMutation = useStudentsImport();

  const openImportDialog = (type: string) => {
    setImportType(type);
    setImportDialogOpen(true);
  };

  const handleImportComplete = () => {
    setImportDialogOpen(false);
    setImportType("");
  };

  const getStatusVariant = (status: string): "default" | "destructive" | "secondary" => {
    if (status === "completed") return "default";
    if (status === "failed") return "destructive";
    return "secondary";
  };

  const getHealthStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    if (status === "clean") return "success";
    if (status === "warning") return "warning";
    return "destructive";
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Data Tools"
        description="CSV templates, import/export, and data management"
      />

      <CsvTemplatesCard />
      <BulkImportCard onOpenImport={openImportDialog} />

      {/* Import History */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TaskAltIcon sx={{ height: 20, width: 20 }} />
            Recent Imports
          </CardTitle>
          <CardDescription>Track server-recorded import jobs. Imports run directly from this page are not recorded here.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* INV-TRUTH-001: query failure precedes the genuine "No imports" state. */}
          {importsError ? (
            <ErrorState
              error={importsError}
              title="Failed to load import history"
              retry={() => void refetchImports()}
            />
          ) : importsLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Loading import history...</Box>
          ) : !recentImports || recentImports.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              No imports yet. Download a template and upload data to get started.
            </Box>
          ) : (
            <Box sx={{ borderRadius: '6px', border: 1, borderColor: 'divider' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentImports.map((import_) => (
                    <TableRow key={import_.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{import_.file_name}</TableCell>
                      <TableCell sx={{ textTransform: 'capitalize' }}>{import_.import_type}</TableCell>
                      <TableCell>
                        {import_.records_success}/{import_.records_total}
                        {import_.records_failed > 0 && (
                          <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>
                            ({import_.records_failed} failed)
                          </Box>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(import_.status)}>{import_.status}</Badge>
                      </TableCell>
                      <TableCell>{new Date(import_.started_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!import_.job_id}
                          onClick={() => {
                            setSelectedImportId(import_.job_id);
                            setDetailsDialogOpen(true);
                          }}
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {hasMoreImports && (
                <Box sx={{ p: 1.5, textAlign: 'center', color: 'text.secondary', typography: 'body2' }}>
                  Showing the {recentImports.length} most recent imports; older imports exist.
                  <Button variant="outline" size="sm" disabled={loadingMoreImports} onClick={() => { void loadMoreImports(); }}>
                    Load older imports
                  </Button>
                </Box>
              )}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Data Health */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <StorageIcon sx={{ height: 20, width: 20 }} />
                Data Health Check
              </CardTitle>
              <CardDescription>Identify and fix data quality issues</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => { void refetchHealth(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }} disabled={healthLoading}>
              <RefreshIcon sx={{ height: 16, width: 16, mr: 1, animation: healthLoading ? 'spin 1s linear infinite' : 'none' }} />
              Refresh
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {/* INV-TRUTH-001: a rejected health-check read is not a clean, blank report. */}
          {healthError ? (
            <ErrorState error={healthError} title="Failed to load data health" retry={() => void refetchHealth()} />
          ) : healthLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Running health checks...</Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {healthChecks?.map((check) => (
                <Box key={check.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>{check.title}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{check.description}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 600, mt: 0.5 }}>
                      {check.count === -1 ? "Check failed" : `${check.count} records found`}
                    </Box>
                  </Box>
                  <Badge variant={getHealthStatusColor(check.status)}>
                    {check.status === "clean" ? "✓ Clean" : check.status === "warning" ? "⚠ Warning" : "✕ Critical"}
                  </Badge>
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      <StaffImportDialog
        open={importDialogOpen && importType === "staff"}
        onOpenChange={setImportDialogOpen}
        onImport={async (data) => staffImportMutation.mutateAsync(data)}
        onComplete={handleImportComplete}
      />

      <StudentsImportDialog
        open={importDialogOpen && importType === "students"}
        onOpenChange={setImportDialogOpen}
        onImport={async (data) => studentsImportMutation.mutateAsync(data)}
        onComplete={handleImportComplete}
      />

      <PlaceholderImportDialog
        open={importDialogOpen && importType !== "staff" && importType !== "students" && importType !== ""}
        onOpenChange={setImportDialogOpen}
        importType={importType}
      />

      {selectedImportId && (
        <ImportDetailsDialog
          importId={selectedImportId}
          open={detailsDialogOpen}
          onOpenChange={setDetailsDialogOpen}
        />
      )}
    </Box>
  );
}
