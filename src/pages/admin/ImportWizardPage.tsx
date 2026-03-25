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
import Box from "@mui/material/Box";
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Import Wizard" description="Import data from CSV files" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <CloudUploadIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{isImporting ? "Importing..." : "Ready"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Files Selected</CardTitle>
            <CloudUploadIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'green.600' }}>{(studentFile ? 1 : 0) + (gradeFile ? 1 : 0)}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
              <CardTitle>Import Students</CardTitle>
            </Box>
            <CardDescription>CSV with: full_name, admission_number, date_of_birth, email, phone, gender</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="students">Select CSV File</Label>
              <Input id="students" type="file" accept=".csv" onChange={(e) => setStudentFile(e.target.files?.[0] || null)} />
            </Box>
            {studentFile && (
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Selected: {studentFile.name}</Box>
            )}
            <Button onClick={handleStudentImport} disabled={!studentFile || isImporting} sx={{ width: '100%' }}>
              {isImporting ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <CloudUploadIcon sx={{ height: 16, width: 16, mr: 1 }} />}
              Import Students
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <GradeIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
              <CardTitle>Import Grades</CardTitle>
            </Box>
            <CardDescription>CSV with: assessment_id, student_id, score, grade, remarks</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="grades">Select CSV File</Label>
              <Input id="grades" type="file" accept=".csv" onChange={(e) => setGradeFile(e.target.files?.[0] || null)} />
            </Box>
            {gradeFile && (
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Selected: {gradeFile.name}</Box>
            )}
            <Button onClick={handleGradeImport} disabled={!gradeFile || isImporting} sx={{ width: '100%' }}>
              {isImporting ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <CloudUploadIcon sx={{ height: 16, width: 16, mr: 1 }} />}
              Import Grades
            </Button>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Instructions</CardTitle></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
          <p>1. Download the CSV template for the type of data you want to import</p>
          <p>2. Fill in the data following the column headers exactly</p>
          <p>3. Save as CSV (UTF-8 encoded)</p>
          <p>4. Select the file and click Import</p>
          <p>5. Review the results and address any errors</p>
        </CardContent>
      </Card>
    </Box>
  );
}
