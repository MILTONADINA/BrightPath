/**
 * Student Bulk Import
 * Import students from CSV/Excel files
 */

import { useState, useRef } from "react";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import GroupAddIcon from "@mui/icons-material/GroupAdd";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useBulkImportStudents, useStudentStats } from "@/hooks/queries/useStudentServices";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { parseCSV } from "@/lib/csvParser";
import { tenantToday } from "@/lib/date/tenant-day";
import { rowToStudentInput } from "@/pages/admin/student-bulk-import-row";
import type { CreateStudentInput } from "@/hooks/queries/useStudentServices";

import Box from "@mui/material/Box";
export default function StudentBulkImport() {

  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ success: number; failed: number; errors?: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useStudentStats();
  const bulkImport = useBulkImportStudents();
  const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleImport = async () => {
    if (!file || isTenantConfigLoading) return;
    const tenantDay = tenantToday(locale.timezone);

    let students: CreateStudentInput[];
    try {
      const rows = await parseCSV(file);
      students = rows
        .map((row, index) => rowToStudentInput(row, index, tenantDay))
        .filter((s) => s.first_name && s.last_name && s.date_of_birth);
    } catch {
      setResult({ success: 0, failed: 1, errors: ["Could not read the file. Please upload a valid CSV with a header row."] });
      return;
    }

    if (students.length === 0) {
      setResult({ success: 0, failed: 1, errors: ["No valid rows found. Each row needs first_name, last_name and date_of_birth."] });
      return;
    }

    bulkImport.mutate(students, {
      onSuccess: (data) => {
        setResult(data);
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      },
      onError: () => {
        setResult({ success: 0, failed: students.length, errors: ["Import failed. Please check your file format."] });
      },
    });
  };

  if (statsLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', minHeight: 200 }}><CircularProgress /></Box>;
  // INV-TRUTH-001: a rejected stats read is unknown, not two zero student totals beside an enabled import form.
  if (statsError) return <ErrorState error={statsError} title="Student totals unavailable" retry={() => void refetchStats()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Student Bulk Import" description="Import students from CSV or Excel files" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <GroupAddIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.total || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Students</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.total || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>File Selected</CardTitle>
            <UploadFileIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file?.name || "None"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Upload Student Data</CardTitle>
          <CardDescription>Upload a CSV or Excel file with student information</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ border: '2px dashed', borderColor: 'divider', borderRadius: '8px', p: 4, textAlign: 'center' }}>
            <UploadFileIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'text.secondary' }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>Drag and drop your file here, or click to browse</Box>
            <Box component="input" ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleFileSelect} sx={{ display: 'none' }} id="file-upload" aria-label="Upload student CSV or Excel file" />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>Select File</Button>
          </Box>

          {file && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <UploadFileIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                <Box component="span" sx={{ fontWeight: 500 }}>{file.name}</Box>
                <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>({(file.size / 1024).toFixed(1)} KB)</Box>
              </Box>
              <Button onClick={() => { void handleImport(); /* handleImport catches its own errors */ }} disabled={bulkImport.isPending || isTenantConfigLoading}>
                {bulkImport.isPending ? (<><CircularProgress sx={{ height: 16, width: 16, mr: 1 }} />Importing...</>) : "Import Students"}
              </Button>
            </Box>
          )}

          {result && (
            <Box sx={{ p: 2, borderRadius: '8px', border: 1, borderColor: result.failed > 0 ? 'warning.light' : 'success.light', bgcolor: result.failed > 0 ? 'warning.50' : 'success.50' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                {result.failed > 0 ? <ErrorIcon sx={{ height: 20, width: 20, color: 'warning.main' }} /> : <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />}
                <Box component="span" sx={{ fontWeight: 500 }}>{result.success} students imported successfully</Box>
              </Box>
              {result.failed > 0 && <Box component="p" sx={{ fontSize: '0.875rem', color: 'warning.main' }}>{result.failed} records failed to import</Box>}
              {result.errors && result.errors.length > 0 && (
                <Box component="ul" sx={{ mt: 1, fontSize: '0.875rem', color: 'error.main' }}>
                  {result.errors.slice(0, 5).map((err) => <li key={err}>• {err}</li>)}
                </Box>
              )}
            </Box>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>File Format Guidelines</CardTitle></CardHeader>
        <CardContent sx={{ fontSize: '0.875rem' }}>
          <p>Your CSV/Excel file should include the following columns:</p>
          <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5, mt: 1 }}>
            <li><strong>first_name</strong> (required)</li>
            <li><strong>last_name</strong> (required)</li>
            <li><strong>email</strong> (optional)</li>
            <li><strong>date_of_birth</strong> (YYYY-MM-DD format)</li>
            <li><strong>gender</strong> (male/female/other)</li>
            <li><strong>grade_level</strong> (e.g., "Grade 10")</li>
            <li><strong>class_name</strong> (optional)</li>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
