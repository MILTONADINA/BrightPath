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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useBulkImportStudents, useStudentStats } from "@/hooks/queries/useStudentServices";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
export default function StudentBulkImport() {
  const { t } = useTranslation('pages');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ success: number; failed: number; errors?: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: stats } = useStudentStats();
  const bulkImport = useBulkImportStudents();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleImport = () => {
    if (!file) return;
    
    const formData = new FormData();
    formData.append("file", file);

    bulkImport.mutate(formData, {
      onSuccess: (data: unknown) => {
        const typedData = data as { success: number; failed: number; errors?: string[] };
        setResult(typedData);
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      },
      onError: () => {
        setResult({ success: 0, failed: 1, errors: ["Import failed. Please check your file format."] });
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Student Bulk Import" description="Import students from CSV or Excel files" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <GroupAddIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats?.total || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Students</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{stats?.total || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">File Selected</CardTitle>
            <UploadFileIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-medium truncate">{file?.name || "None"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload Student Data</CardTitle>
          <CardDescription>Upload a CSV or Excel file with student information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="border-2 border-dashed rounded-lg p-8 text-center">
            <UploadFileIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground mb-4">Drag and drop your file here, or click to browse</p>
            <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleFileSelect} className="hidden" id="file-upload" aria-label="Upload student CSV or Excel file" />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>Select File</Button>
          </div>

          {file && (
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div className="flex items-center gap-2">
                <UploadFileIcon className="h-5 w-5 text-blue-500" />
                <span className="font-medium">{file.name}</span>
                <span className="text-muted-foreground text-sm">({(file.size / 1024).toFixed(1)} KB)</span>
              </div>
              <Button onClick={handleImport} disabled={bulkImport.isPending}>
                {bulkImport.isPending ? (<><CircularProgress className="h-4 w-4 mr-2" />Importing...</>) : "Import Students"}
              </Button>
            </div>
          )}

          {result && (
            <div className={`p-4 rounded-lg ${result.failed > 0 ? "bg-yellow-50 border border-yellow-200" : "bg-green-50 border border-green-200"}`}>
              <div className="flex items-center gap-2 mb-2">
                {result.failed > 0 ? <ErrorIcon className="h-5 w-5 text-yellow-500" /> : <CheckCircleIcon className="h-5 w-5 text-green-500" />}
                <span className="font-medium">{result.success} students imported successfully</span>
              </div>
              {result.failed > 0 && <p className="text-sm text-yellow-700">{result.failed} records failed to import</p>}
              {result.errors && result.errors.length > 0 && (
                <ul className="mt-2 text-sm text-red-600">
                  {result.errors.slice(0, 5).map((err) => <li key={err}>• {err}</li>)}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>File Format Guidelines</CardTitle></CardHeader>
        <CardContent className="prose text-sm">
          <p>Your CSV/Excel file should include the following columns:</p>
          <ul className="list-disc list-inside space-y-1 mt-2">
            <li><strong>first_name</strong> (required)</li>
            <li><strong>last_name</strong> (required)</li>
            <li><strong>email</strong> (optional)</li>
            <li><strong>date_of_birth</strong> (YYYY-MM-DD format)</li>
            <li><strong>gender</strong> (male/female/other)</li>
            <li><strong>grade_level</strong> (e.g., "Grade 10")</li>
            <li><strong>class_name</strong> (optional)</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
