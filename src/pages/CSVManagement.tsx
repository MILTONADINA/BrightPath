import { useState } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import TableChartIcon from "@mui/icons-material/TableChart";
import { CSVImportWizard } from "@/components/csv/CSVImportWizard";
import { CSVExportButton } from "@/components/csv/CSVExportButton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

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
  const { data: students = [], isLoading: loadingStudents } = useQuery<StudentExport[]>({
    queryKey: ["export-students", profile?.school_id],
    queryFn: async (): Promise<StudentExport[]> => {
      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          admission_number,
          admission_date,
          status,
          guardian_name,
          guardian_phone,
          guardian_email,
          guardian_relationship,
          medical_info,
          profiles!inner (
            full_name,
            email,
            phone,
            date_of_birth,
            gender
          )
        `)
        .eq("profiles.school_id", profile?.school_id);
      
      if (error) throw error;
      
      // Flatten the data
      return (data || []).map((s: unknown) => ({
        full_name: s.profiles?.full_name || null,
        email: s.profiles?.email || null,
        phone: s.profiles?.phone || null,
        date_of_birth: s.profiles?.date_of_birth || null,
        gender: s.profiles?.gender || null,
        admission_number: s.admission_number,
        admission_date: s.admission_date,
        status: s.status,
        guardian_name: s.guardian_name,
        guardian_phone: s.guardian_phone,
        guardian_email: s.guardian_email,
        guardian_relationship: s.guardian_relationship,
        medical_info: s.medical_info
      }));
    },
    enabled: !!profile?.school_id && exportType === "students"
  });

  // Fetch staff
  const { data: staff = [], isLoading: loadingStaff } = useQuery<StaffExport[]>({
    queryKey: ["export-staff", profile?.school_id],
    queryFn: async (): Promise<StaffExport[]> => {
      const { data, error } = await supabase
        .from("staff")
        .select(`
          id,
          employee_number,
          hire_date,
          profiles!inner (
            full_name,
            email,
            phone
          ),
          user_roles!inner (
            role
          )
        `)
        .eq("profiles.school_id", profile?.school_id);
      
      if (error) throw error;
      
      // Flatten the data
      return (data || []).map((s: unknown) => ({
        full_name: s.profiles?.full_name || null,
        email: s.profiles?.email || null,
        phone: s.profiles?.phone || null,
        employee_number: s.employee_number,
        hire_date: s.hire_date,
        role: s.user_roles?.[0]?.role || 'N/A'
      }));
    },
    enabled: !!profile?.school_id && exportType === "staff"
  });


  const getExportData = (): Record<string, unknown>[] => {
    if (exportType === "students") return students as Record<string, unknown>[];
    if (exportType === "staff") return staff as Record<string, unknown>[];
    return [];
  };

  const getFilename = () => {
    const date = new Date().toISOString().split('T')[0];
    return `${exportType}_export_${date}`;
  };

  const isLoading = loadingStudents || loadingStaff;

  // Block if user has no school context
  if (!profile?.school_id) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">CSV Import/Export</h1>
          <p className="text-muted-foreground mt-2">
            Bulk import and export data using CSV files
          </p>
        </div>
        <Alert variant="destructive">
          <ErrorIcon className="h-4 w-4" />
          <AlertTitle>School Context Required</AlertTitle>
          <AlertDescription>
            You must have a school assigned to import or export data. Please contact your administrator or select a school context.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-8 sm:space-y-6">
      <div>
        <h1 className="text-5xl sm:text-3xl font-bold">CSV Import/Export</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Bulk import and export data using CSV files
        </p>
      </div>

      <Tabs defaultValue="import">
        <TabsList>
          <TabsTrigger value="import" className="touch-manipulation">Import</TabsTrigger>
          <TabsTrigger value="export" className="touch-manipulation">Export</TabsTrigger>
        </TabsList>

        <TabsContent value="import">
          <CSVImportWizard />
        </TabsContent>

        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3 sm:gap-2">
                <TableChartIcon className="h-8 w-8 sm:h-5 sm:w-5" />
                Export Data
              </CardTitle>
              <CardDescription>
                Download your data in Excel format for external analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 sm:space-y-4">
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="export-type">Select Data to Export</Label>
                  <Select value={exportType} onValueChange={setExportType}>
                    <SelectTrigger id="export-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="students">Students</SelectItem>
                      <SelectItem value="staff">Staff</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <CSVExportButton
                  data={getExportData()}
                  filename={getFilename()}
                  entityType={exportType}
                />

                {isLoading && (
                  <p className="text-sm text-muted-foreground">Loading data...</p>
                )}
                
                {!isLoading && getExportData().length === 0 && (
                  <Alert>
                    <ErrorIcon className="h-4 w-4" />
                    <AlertDescription>
                      No {exportType} data found to export.
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
