/**
 * Data Tools
 * CSV templates, imports/exports, data health checks
 */

import React, { useState, useRef } from "react";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import StorageIcon from "@mui/icons-material/Storage";
import UploadIcon from "@mui/icons-material/Upload";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useImportHistory, useDataHealthChecks, useStaffImport, useStudentsImport } from "@/hooks/useDataTools";
import { toast } from "sonner";
import {
  downloadStudentsTemplate,
  downloadStaffTemplate,
  downloadClassesTemplate,
  downloadFeesTemplate
} from "@/lib/templates/csv-templates";
import { ImportWizard } from "@/components/import/ImportWizard";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { bulkImportStaff, bulkImportStudents } from "@/lib/csvParser";
import { prodConsole } from "@/lib/production-logger";
import { ImportDetailsDialog } from "@/components/admin/ImportDetailsDialog";
import Box from "@mui/material/Box";

export default function DataTools() {
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importType, setImportType] = useState<string>("");
  const [selectedImportId, setSelectedImportId] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: recentImports, isLoading: importsLoading } = useImportHistory();
  const { data: healthChecks, isLoading: healthLoading, refetch: refetchHealth } = useDataHealthChecks();
  const staffImportMutation = useStaffImport();
  const studentsImportMutation = useStudentsImport();

  const templates = [
    {
      name: "Students Import",
      type: "students",
      description: "Bulk import student records with guardian info",
      download: downloadStudentsTemplate,
    },
    {
      name: "Staff Import",
      type: "staff",
      description: "Bulk import staff with roles and departments",
      download: downloadStaffTemplate,
    },
    {
      name: "Classes & Sections",
      type: "classes",
      description: "Import class structures and sections",
      download: downloadClassesTemplate,
    },
    {
      name: "Fee Structures",
      type: "fees",
      description: "Import fee profiles and structures",
      download: downloadFeesTemplate,
    },
  ];

  const handleTemplateDownload = (template: typeof templates[0]) => {
    try {
      template.download();
      toast.success(`${template.name} template downloaded`);
    } catch (error) {
      prodConsole.error("Template download failed:", error);
      toast.error("Failed to download template");
    }
  };

  const openImportDialog = (type: string) => {
    setImportType(type);
    setImportDialogOpen(true);
  };

  const handleStaffImport = async (data: Record<string, unknown>[]) => {
    return await staffImportMutation.mutateAsync(data);
  };

  const handleStudentsImport = async (data: Record<string, unknown>[]) => {
    return await studentsImportMutation.mutateAsync(data);
  };

  const getStatusVariant = (status: string): "default" | "destructive" | "secondary" => {
    if (status === "completed") return "default";
    if (status === "failed") return "destructive";
    return "secondary";
  };

  const getHealthStatusColor = (status: string) => {
    if (status === "clean") return "bg-success/10 text-success";
    if (status === "warning") return "bg-warning/10 text-warning";
    return "bg-destructive/10 text-destructive";
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Data Tools"
        description="CSV templates, import/export, and data management"
      />

      {/* CSV Templates */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DownloadIcon sx={{ height: 20, width: 20 }} />
            CSV Templates
          </CardTitle>
          <CardDescription>
            Download templates for bulk data imports
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {templates.map((template) => (
              <Box
                key={template.type} sx={{ transition: 'color 150ms, background-color 150ms', border: 1, borderColor: 'divider', borderRadius: '8px', p: 2, '&:hover': { bgcolor: 'action.hover' } }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, flex: 1 }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>{template.name}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{template.description}</Box>
                  </Box>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTemplateDownload(template)}
                    sx={{ ml: 1, flexShrink: 0 }}
                  >
                    <DownloadIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* Bulk Import */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <UploadIcon sx={{ height: 20, width: 20 }} />
            Bulk Import
          </CardTitle>
          <CardDescription>
            Upload CSV files to import data in bulk
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {templates.map((template) => (
              <Button
                key={template.type}
                variant="outline"
                sx={{ height: 'auto', p: 2, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}
                onClick={() => openImportDialog(template.type)}
              >
                <UploadIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                <Box sx={{ textAlign: 'left' }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>Import {template.name.replace(" Import", "")}</Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                    Upload CSV or Excel file
                  </Box>
                </Box>
              </Button>
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* Import History */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TaskAltIcon sx={{ height: 20, width: 20 }} />
            Recent Imports
          </CardTitle>
          <CardDescription>
            Track your data import operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          {importsLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              Loading import history...
            </Box>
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
                        <Badge variant={getStatusVariant(import_.status)}>
                          {import_.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(import_.started_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedImportId(import_.id);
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
              <CardDescription>
                Identify and fix data quality issues
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchHealth()}
              disabled={healthLoading}
            >
              <RefreshIcon sx={{ height: 16, width: 16, mr: 1, animation: healthLoading ? 'spin 1s linear infinite' : 'none' }} />
              Refresh
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {healthLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              Running health checks...
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {healthChecks?.map((check) => (
                <Box
                  key={check.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>{check.title}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{check.description}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 600, mt: 0.5 }}>
                      {check.count === -1 ? "Check failed" : `${check.count} records found`}
                    </Box>
                  </Box>
                  <Badge
                    variant="outline"
                    className={getHealthStatusColor(check.status)}
                  >
                    {check.status === "clean" ? "✓ Clean" :
                     check.status === "warning" ? "⚠ Warning" :
                     "✕ Critical"}
                  </Badge>
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Import Dialog - Staff */}
      <Dialog open={importDialogOpen && importType === "staff"} onOpenChange={setImportDialogOpen}>
        <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>Import Staff Members</DialogTitle>
            <DialogDescription>
              Upload a CSV or Excel file to bulk import staff members
            </DialogDescription>
          </DialogHeader>
          <ImportWizard
            title="Staff Import"
            description="Import multiple staff members at once"
            requiredFields={["full_name", "role"]}
            optionalFields={["email", "phone", "department_name", "hire_date"]}
            fieldAliases={{
              full_name: ["name", "full name", "staff name"],
              department_name: ["department", "dept", "department name", "departments"],
              hire_date: ["date hired", "employment date", "start date"],
              role: ["user role", "staff role", "position"],
              email: ["email address"],
            }}
            templateData={[
              {
                full_name: "John Doe",
                email: "john.doe@school.com",
                phone: "+254712345678",
                role: "teacher",
                department_name: "Mathematics",
                hire_date: "2024-01-15",
              },
            ]}
            dataCleaners={{
              email: (value) => value.toLowerCase().trim(),
              role: (value) => value.toLowerCase().trim(),
              department_name: (value) => typeof value === 'string' ? value.trim() : value,
            }}
            onImport={handleStaffImport}
            onComplete={() => {
              setImportDialogOpen(false);
              setImportType("");
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Import Dialog - Students */}
      <Dialog open={importDialogOpen && importType === "students"} onOpenChange={setImportDialogOpen}>
        <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>Import Students</DialogTitle>
            <DialogDescription>
              Upload a CSV or Excel file to bulk import students
            </DialogDescription>
          </DialogHeader>
          <ImportWizard
            title="Students Import"
            description="Import multiple students at once"
            requiredFields={["admission_number", "full_name"]}
            optionalFields={["email", "phone", "date_of_birth", "gender", "admission_date", "guardian_name", "guardian_phone", "guardian_email", "guardian_relationship", "medical_info"]}
            fieldAliases={{
              full_name: ["name", "student name", "full name"],
              admission_number: ["admission number", "adm no", "student id", "student_id"],
              date_of_birth: ["dob", "birth date", "date of birth"],
              guardian_name: ["parent name", "guardian name"],
              guardian_phone: ["parent phone", "guardian phone"],
              guardian_email: ["parent email", "guardian email"],
              guardian_relationship: ["relationship", "relation"],
              medical_info: ["medical", "health info", "allergies"],
            }}
            templateData={[
              {
                admission_number: "ADM-2025-001",
                full_name: "John Doe",
                email: "john.doe@example.com",
                phone: "+254712345678",
                date_of_birth: "2010-03-15",
                gender: "male",
                admission_date: "2025-01-15",
                guardian_name: "Jane Doe",
                guardian_phone: "+254723456789",
                guardian_email: "jane.doe@example.com",
                guardian_relationship: "mother",
                medical_info: "No known allergies",
              },
            ]}
            dataCleaners={{
              email: (value) => value.toLowerCase().trim(),
              guardian_email: (value) => value.toLowerCase().trim(),
              gender: (value) => value.toLowerCase().trim(),
            }}
            onImport={handleStudentsImport}
            onComplete={() => {
              setImportDialogOpen(false);
              setImportType("");
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Placeholder dialog for other import types */}
      <Dialog
        open={importDialogOpen && importType !== "staff" && importType !== "students" && importType !== ""}
        onOpenChange={setImportDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import {importType}</DialogTitle>
            <DialogDescription>
              This import wizard is being configured. For now, please use the dedicated pages:
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>
              • Classes: Go to <strong>Academic Structure</strong> page
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>
              • Fees: Go to <strong>Finance</strong> section
            </Box>
          </Box>
          <Button onClick={() => setImportDialogOpen(false)}>
            Got it
          </Button>
        </DialogContent>
      </Dialog>

      {/* Import Details Dialog */}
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
