/**
 * Import Wizard Page
 * Import students and grades from CSV
 */

import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import PersonIcon from "@mui/icons-material/Person";
import GradeIcon from "@mui/icons-material/Grade";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useImport } from "@/hooks/useImport";
import { useState } from "react";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
export default function ImportWizardPage() {
  const { t } = useTranslation('pages');
  const { importStudents, importGrades, isImporting } = useImport();
  const [studentFile, setStudentFile] = useState<File | null>(null);
  const [gradeFile, setGradeFile] = useState<File | null>(null);

  const handleStudentImport = () => {
    if (studentFile) importStudents(studentFile);
  };

  const handleGradeImport = () => {
    if (gradeFile) importGrades(gradeFile);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Import Wizard" description="Import data from CSV files" />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <CloudUploadIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold">{isImporting ? "Importing..." : "Ready"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Files Selected</CardTitle>
            <CloudUploadIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-xl font-bold text-green-600">{(studentFile ? 1 : 0) + (gradeFile ? 1 : 0)}</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <PersonIcon className="h-5 w-5 text-blue-500" />
              <CardTitle>Import Students</CardTitle>
            </div>
            <CardDescription>CSV with: full_name, admission_number, date_of_birth, email, phone, gender</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="students">Select CSV File</Label>
              <Input id="students" type="file" accept=".csv" onChange={(e) => setStudentFile(e.target.files?.[0] || null)} />
            </div>
            {studentFile && (
              <div className="text-sm text-muted-foreground">Selected: {studentFile.name}</div>
            )}
            <Button onClick={handleStudentImport} disabled={!studentFile || isImporting} className="w-full">
              {isImporting ? <CircularProgress className="h-4 w-4 mr-2" /> : <CloudUploadIcon className="h-4 w-4 mr-2" />}
              Import Students
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <GradeIcon className="h-5 w-5 text-purple-500" />
              <CardTitle>Import Grades</CardTitle>
            </div>
            <CardDescription>CSV with: assessment_id, student_id, score, grade, remarks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="grades">Select CSV File</Label>
              <Input id="grades" type="file" accept=".csv" onChange={(e) => setGradeFile(e.target.files?.[0] || null)} />
            </div>
            {gradeFile && (
              <div className="text-sm text-muted-foreground">Selected: {gradeFile.name}</div>
            )}
            <Button onClick={handleGradeImport} disabled={!gradeFile || isImporting} className="w-full">
              {isImporting ? <CircularProgress className="h-4 w-4 mr-2" /> : <CloudUploadIcon className="h-4 w-4 mr-2" />}
              Import Grades
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Instructions</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>1. Download the CSV template for the type of data you want to import</p>
          <p>2. Fill in the data following the column headers exactly</p>
          <p>3. Save as CSV (UTF-8 encoded)</p>
          <p>4. Select the file and click Import</p>
          <p>5. Review the results and address any errors</p>
        </CardContent>
      </Card>
    </div>
  );
}
