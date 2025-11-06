/**
 * Data Tools
 * CSV templates, imports/exports, data health checks
 */

import React, { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Download, Upload, FileCheck, Database, RefreshCw } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { runHealthChecks, type HealthCheck } from "@/lib/data-health";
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

export default function DataTools() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importType, setImportType] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // Fetch recent imports from database
  const { data: recentImports, isLoading: importsLoading } = useQuery({
    queryKey: ["import-history", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("import_history")
        .select(`
          id,
          import_type,
          file_name,
          records_total,
          records_success,
          records_failed,
          status,
          started_at,
          completed_at
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("started_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch data health checks
  const { data: healthChecks, isLoading: healthLoading, refetch: refetchHealth } = useQuery({
    queryKey: ["data-health", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return await runHealthChecks(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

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

  const handleStaffImport = async (data: unknown[]) => {
    const result = await bulkImportStaff(data);

    // Record in import history
    if (profile?.tenant_id && profile?.school_id) {
      await supabase.from("import_history").insert({
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        user_id: profile.id,
        import_type: "staff",
        file_name: "Manual Import",
        records_total: data.length,
        records_success: result.success,
        records_failed: result.failed,
        records_duplicates: 0,
        status: result.failed === 0 ? "completed" : "partial",
        completed_at: new Date().toISOString(),
      });
    }

    queryClient.invalidateQueries({ queryKey: ["import-history"] });
    queryClient.invalidateQueries({ queryKey: ["staff"] });

    return result;
  };

  const handleStudentsImport = async (data: unknown[]) => {
    const result = await bulkImportStudents(data);

    // Record in import history
    if (profile?.tenant_id && profile?.school_id) {
      await supabase.from("import_history").insert({
        tenant_id: profile.tenant_id,
        school_id: profile.school_id,
        user_id: profile.id,
        import_type: "students",
        file_name: "Manual Import",
        records_total: data.length,
        records_success: result.success,
        records_failed: result.failed,
        records_duplicates: 0,
        status: result.failed === 0 ? "completed" : "partial",
        completed_at: new Date().toISOString(),
      });
    }

    queryClient.invalidateQueries({ queryKey: ["import-history"] });
    queryClient.invalidateQueries({ queryKey: ["students"] });

    return result;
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
    <div className="space-y-6">
      <PageHeader
        title="Data Tools"
        description="CSV templates, import/export, and data management"
      />

      {/* CSV Templates */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            CSV Templates
          </CardTitle>
          <CardDescription>
            Download templates for bulk data imports
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((template) => (
              <div
                key={template.type}
                className="border rounded-lg p-4 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1 flex-1">
                    <h4 className="font-medium">{template.name}</h4>
                    <p className="text-sm text-muted-foreground">{template.description}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTemplateDownload(template)}
                    className="ml-2 shrink-0"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Bulk Import */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Bulk Import
          </CardTitle>
          <CardDescription>
            Upload CSV files to import data in bulk
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((template) => (
              <Button
                key={template.type}
                variant="outline"
                className="h-auto p-4 flex flex-col items-start gap-2"
                onClick={() => openImportDialog(template.type)}
              >
                <Upload className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <p className="font-medium">Import {template.name.replace(" Import", "")}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Upload CSV or Excel file
                  </p>
                </div>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Import History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileCheck className="h-5 w-5" />
            Recent Imports
          </CardTitle>
          <CardDescription>
            Track your data import operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          {importsLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading import history...
            </div>
          ) : !recentImports || recentImports.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No imports yet. Download a template and upload data to get started.
            </div>
          ) : (
            <div className="rounded-md border">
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
                      <TableCell className="font-medium">{import_.file_name}</TableCell>
                      <TableCell className="capitalize">{import_.import_type}</TableCell>
                      <TableCell>
                        {import_.records_success}/{import_.records_total}
                        {import_.records_failed > 0 && (
                          <span className="text-destructive ml-1">
                            ({import_.records_failed} failed)
                          </span>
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
                            // Navigate to import details or show dialog
                            toast.info("Import details view coming soon");
                          }}
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Health */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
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
              <RefreshCw className={`h-4 w-4 mr-2 ${healthLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {healthLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Running health checks...
            </div>
          ) : (
            <div className="space-y-4">
              {healthChecks?.map((check) => (
                <div
                  key={check.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex-1">
                    <h4 className="font-medium">{check.title}</h4>
                    <p className="text-sm text-muted-foreground">{check.description}</p>
                    <p className="text-sm font-semibold mt-1">
                      {check.count === -1 ? "Check failed" : `${check.count} records found`}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={getHealthStatusColor(check.status)}
                  >
                    {check.status === "clean" ? "✓ Clean" :
                     check.status === "warning" ? "⚠ Warning" :
                     "✕ Critical"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Import Dialog - Staff */}
      <Dialog open={importDialogOpen && importType === "staff"} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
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
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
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
          <div className="space-y-2">
            <p className="text-sm">
              • Classes: Go to <strong>Academic Structure</strong> page
            </p>
            <p className="text-sm">
              • Fees: Go to <strong>Finance</strong> section
            </p>
          </div>
          <Button onClick={() => setImportDialogOpen(false)}>
            Got it
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
