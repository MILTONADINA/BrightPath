import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import { downloadDayLabel } from "@/lib/utils/download";
import TableChartIcon from "@mui/icons-material/TableChart";
import { CSVImportWizard } from "@/components/csv/CSVImportWizard";
import { CSVExportButton } from "@/components/csv/CSVExportButton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentsForExport, fetchStaffForExport } from "@/lib/api/students";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Box } from "@mui/material";

type StudentExport = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  admission_number: string;
  admission_date: string | null;
  status: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  medical_info: string | null;
};

type StaffExport = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  employee_number: string;
  hire_date: string | null;
  role: string;
};


export default function CSVManagement() {
  const { profile } = useAuth();
  const [exportType, setExportType] = useState<string>("students");

  // Fetch students
  const { data: students = [], isLoading: loadingStudents, error: studentsError } = useQuery<StudentExport[]>({
    queryKey: ["export-students", profile?.school_id],
    queryFn: async (): Promise<StudentExport[]> => {
      const data = await fetchStudentsForExport(profile?.school_id || "");
      return data as StudentExport[];
    },
    enabled: !!profile?.school_id && exportType === "students"
  });

  // Fetch staff
  const { data: staff = [], isLoading: loadingStaff, error: staffError } = useQuery<StaffExport[]>({
    queryKey: ["export-staff", profile?.school_id],
    queryFn: async (): Promise<StaffExport[]> => {
      const data = await fetchStaffForExport(profile?.school_id || "");
      return data as StaffExport[];
    },
    enabled: !!profile?.school_id && exportType === "staff"
  });


  const getExportData = (): Record<string, unknown>[] => {
    if (exportType === "students") return students as Record<string, unknown>[];
    if (exportType === "staff") return staff as Record<string, unknown>[];
    return [];
  };

  const getFilename = () => {
    const date = downloadDayLabel();
    return `${exportType}_export_${date}`;
  };

  const isLoading = loadingStudents || loadingStaff;
  const exportError = exportType === "students" ? studentsError : staffError;

  // Block if user has no school context
  if (!profile?.school_id) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>CSV Import/Export</Box>
          <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>
            Bulk import and export data using CSV files
          </Box>
        </div>
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertTitle>School Context Required</AlertTitle>
          <AlertDescription>
            You must have a school assigned to import or export data. Please contact your administrator or select a school context.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>CSV Import/Export</Box>
        <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
          Bulk import and export data using CSV files
        </Box>
      </div>

      <Tabs defaultValue="import">
        <TabsList>
          <TabsTrigger value="import">Import</TabsTrigger>
          <TabsTrigger value="export">Export</TabsTrigger>
        </TabsList>

        <TabsContent value="import">
          <CSVImportWizard />
        </TabsContent>

        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TableChartIcon sx={{ height: 20, width: 20 }} />
                Export Data
              </CardTitle>
              <CardDescription>
                Download your data in Excel format for external analysis
              </CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="export-type">Select Data to Export</Label>
                  <Select value={exportType} onValueChange={setExportType}>
                    <SelectTrigger id="export-type" sx={{ width: '100%' }}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="students">Students</SelectItem>
                      <SelectItem value="staff">Staff</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>

                {!exportError && (
                  <CSVExportButton
                    data={getExportData()}
                    filename={getFilename()}
                    entityType={exportType}
                  />
                )}

                {isLoading && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Loading data...</Box>
                )}

                {exportError && (
                  <Alert variant="destructive">
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>
                      This school-scoped export could not be produced. No
                      tenant-wide file was substituted; retry after the export
                      service can confirm this school's scope.
                    </AlertDescription>
                  </Alert>
                )}

                {!isLoading && !exportError && getExportData().length === 0 && (
                  <Alert>
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>
                      No {exportType} data found to export.
                    </AlertDescription>
                  </Alert>
                )}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
