import { useState } from "react";
import { createCsvBlob } from '@/lib/exports/portal-export';
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { Progress } from "@/components/ui/progress";
import {
  parseCSV,
  bulkImportStudents,
  bulkImportStaff,
  bulkImportCourses,
  bulkImportFeeStructures,
} from "@/lib/csvParser";
import { useAuth } from "@/contexts/AuthContext";
import { downloadBlob } from "@/lib/utils/download";
import { serializeCsvTemplate } from '@/lib/csv/serializeCsv';
import { tenantToday } from "@/lib/date/tenant-day";
import { CSVImportResult } from "./CSVImportResult";

import { safeLogger } from "@/lib/pii-safe-logger";
import { Box } from "@mui/material";

type EntityType = "students" | "staff" | "courses" | "fees";

interface LocalImportResult {
  success: number;
  failed: number;
  errors: string[];
}

export function CSVImportWizard() {
  const [entityType, setEntityType] = useState<EntityType>("students");
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<LocalImportResult | null>(null);
  const { toast } = useToast();
  const { profile } = useAuth();
  const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResult(null);
    }
  };

  const handleImport = async () => {
    if (!file) {
      toast({
        title: "No file selected",
        description: "Please select a CSV file to import",
        variant: "destructive",
      });
      return;
    }

    // Preflight: ensure school context
    if (!profile?.id || !profile?.tenant_id || !profile?.school_id) {
      toast({
        title: "School Context Required",
        description:
          "You must have a school assigned to import data. Contact your administrator.",
        variant: "destructive",
      });
      setResult({
        success: 0,
        failed: 0,
        errors: [
          "School context missing. You must have a school assigned to import data.",
        ],
      });
      return;
    }
    if (isTenantConfigLoading) {
      toast({ title: "Import Not Ready", description: "Tenant calendar configuration is still loading", variant: "destructive" });
      return;
    }

    safeLogger.log("Starting CSV import for:", entityType);
    setImporting(true);
    setProgress(0);
    setResult(null);

    try {
      safeLogger.log("Parsing CSV file");
      const data = await parseCSV(file);
      safeLogger.logMetrics({ action: "csv_parsed", rows: data.length });
      if (data.length === 0) {
        throw new Error("No data found in CSV file");
      }

      // Import based on entity type
      let importResult;
      const context = {
        userId: profile.id,
        tenantId: profile.tenant_id,
        schoolId: profile.school_id,
        // One tenant day spans the whole batch (INV-TIME-001/003).
        tenantDay: tenantToday(locale.timezone),
      };

      safeLogger.log("Executing bulk import for:", entityType);
      if (entityType === "students") {
        importResult = await bulkImportStudents(data, context, (prog) => {
          setProgress(prog);
        });
      } else if (entityType === "staff") {
        importResult = await bulkImportStaff(data, context, (prog) => {
          setProgress(prog);
        });
      } else if (entityType === "courses") {
        importResult = await bulkImportCourses(data, context, (prog) => {
          setProgress(prog);
        });
      } else if (entityType === "fees") {
        importResult = await bulkImportFeeStructures(data, context, (prog) => {
          setProgress(prog);
        });
      } else {
        // This should never be reached due to TypeScript type checking, but serves as a safety check
        // Supported entity types: students, staff, courses, fees
        // If additional entity types are needed, implement the corresponding bulkImport function
        throw new Error(
          `Bulk import for "${entityType}" is not yet supported. ` +
            `Currently supported entity types are: students, staff, courses, and fees.`
        );
      }

      safeLogger.logMetrics({
        action: "import_completed",
        success: importResult.success,
        failed: importResult.failed,
      });

      // Format errors for display
      const formattedErrors = importResult.errors.map(
        (err) => `Row ${err.row}: ${err.error} (${JSON.stringify(err.data)})`
      );

      setResult({
        success: importResult.success,
        failed: importResult.failed,
        errors: formattedErrors,
      });

      if (importResult.success > 0) {
        toast({
          title:
            importResult.failed > 0
              ? "Import Complete (with errors)"
              : "Import Complete",
          description: `Successfully created ${
            importResult.success
          } ${entityType} record${importResult.success === 1 ? "" : "s"}${
            importResult.failed > 0
              ? `. ${importResult.failed} failed - see details below.`
              : ""
          }`,
        });
      } else {
        toast({
          title: "Import Failed",
          description:
            formattedErrors[0] ||
            "No records were created. Check the error details below.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Import Failed",
        description:
          error instanceof Error
            ? error.message
            : "An error occurred during import",
        variant: "destructive",
      });
      setResult({
        success: 0,
        failed: 0,
        errors: [error instanceof Error ? error.message : "Unknown error"],
      });
    } finally {
      setImporting(false);
      setProgress(100);
    }
  };

  const downloadTemplate = () => {
    const templates = {
      students:
        'full_name,email,phone,date_of_birth,gender,admission_number,admission_date,guardian_name,guardian_phone,guardian_email,guardian_relationship,medical_info\nJohn Doe,john@example.com,+254712345678,2010-01-15,male,STU-2025-001,2025-01-17,Jane Doe,+254723456789,jane@example.com,Mother,No known allergies',
      staff:
        'full_name,role,email,phone,department_name,username\nJohn Smith,teacher,john.smith@school.com,+254712345678,Mathematics,john.smith',
      courses:
        'code,name,program,department,credits,description\nMATH101,Introduction to Algebra,Form 1,Mathematics,4,Basic algebraic concepts\nPHYS101,Physics Fundamentals,Form 1,Science,4,Introduction to physics principles',
      fees: 'name,description,amount,due_date,category,is_mandatory\nTuition Fees,Annual tuition fees,50000,2025-09-01,tuition,true\nActivity Fees,School activities and events,5000,2025-09-01,activities,false',
    };

    const content = serializeCsvTemplate(templates[entityType]);
    const blob = createCsvBlob(content);
    downloadBlob(blob, `${entityType}_template.csv`);

    toast({
      title: "Template Downloaded",
      description: `${entityType} CSV template has been downloaded`,
    });
  };

  return (
    <Card>
      <CardHeader sx={{ pb: 1.5 }}>
        <CardTitle sx={{ fontSize: '1.125rem' }}>CSV Import</CardTitle>
        <CardDescription sx={{ fontSize: '0.875rem' }}>
          Bulk import from CSV with validation
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <div>
          <Label htmlFor="entity-type">Entity Type</Label>
          <Select
            value={entityType}
            onValueChange={(value) => setEntityType(value as EntityType)}
          >
            <SelectTrigger id="entity-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="students">Students</SelectItem>
              <SelectItem value="staff">Staff</SelectItem>
              <SelectItem value="courses">Courses</SelectItem>
              <SelectItem value="fees">Fee Structures</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="csv-file">CSV File</Label>
          <Input
            id="csv-file"
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            disabled={importing}
          />
          {file && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
              Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
            </Box>
          )}
        </div>

        {importing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Progress value={progress} />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {progress}% complete
            </Box>
          </Box>
        )}

        {result && <CSVImportResult result={result} />}

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            onClick={() => { void handleImport(); }}
            disabled={!file || importing}
            size="sm"
          >
            <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Import
          </Button>
          <Button variant="outline" onClick={downloadTemplate} size="sm">
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Template
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
