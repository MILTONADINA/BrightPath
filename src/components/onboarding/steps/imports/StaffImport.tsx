import { useState, useRef } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";
import { Analytics } from "@/lib/analytics";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import ExcelJS from "exceljs";
import { exportAOAToExcel, readExcelFile } from "@/lib/excel-utils";
import { downloadBlob } from "@/lib/utils/download";

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

interface ParsedStaff {
  row: number;
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  employee_number: string;
  department: string;
  specialization?: string;
  qualification?: string;
  hire_date: string;
  // NEW: Role assignment fields
  roles?: string; // Comma-separated: "teacher,class_teacher,hod"
  class_teacher_for?: string; // Class name if they're a class teacher
  hod_for?: string; // Department name if they're HOD
  subjects_taught?: string; // Comma-separated subject codes
}

interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function StaffImport({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedStaff[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = async (format: "csv" | "xlsx" = "csv") => {
    const data = [
      [
        "full_name",
        "email",
        "phone",
        "date_of_birth",
        "gender",
        "employee_number",
        "department",
        "specialization",
        "qualification",
        "hire_date",
        "roles",
        "class_teacher_for",
        "hod_for",
        "subjects_taught",
      ],
      [
        "Alice Johnson",
        "alice.j@example.com",
        "+254700000005",
        "1985-05-12",
        "female",
        "EMP001",
        "Mathematics",
        "Mathematics Education",
        "Bachelor of Education",
        "2020-08-01",
        "teacher,class_teacher",
        "Form 1A",
        "",
        "MATH101,MATH102",
      ],
      [
        "Bob Wilson",
        "bob.w@example.com",
        "+254700000006",
        "1978-11-30",
        "male",
        "EMP002",
        "Science",
        "Physics",
        "Master of Science",
        "2018-01-15",
        "teacher,hod",
        "",
        "Science",
        "PHYS101,PHYS102,CHEM101",
      ],
    ];

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Staff");
      
      // Add headers
      ws.addRow(data[0]);
      
      // Add sample data
      data.slice(1).forEach(row => ws.addRow(row));
      
      // Add dropdown for gender (column E, index 5)
      for (let i = 2; i <= 100; i++) {
        ws.getCell(`E${i}`).dataValidation = {
          type: "list",
          allowBlank: false,
          formulae: ['"male,female,other"'],
          showErrorMessage: true,
          errorTitle: "Invalid Gender",
          error: "Please select: male, female, or other"
        };
      }
      
      // Add dropdown for roles (column K, index 11)
      for (let i = 2; i <= 100; i++) {
        ws.getCell(`K${i}`).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: ['"teacher,class_teacher,hod,dos,admin,principal"'],
          showErrorMessage: true,
          errorTitle: "Invalid Roles",
          error: "Enter comma-separated roles: teacher,class_teacher,hod,dos,admin,principal"
        };
      }
      
      // Try to add dropdown for department (column G, index 7) from database
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("tenant_id")
            .eq("id", user.id)
            .single();
          
          if (profile?.tenant_id) {
            const { data: departments } = await supabase
              .from("departments")
              .select("name")
              .eq("tenant_id", profile.tenant_id);
            
            if (departments && departments.length > 0) {
              const deptNames = departments.map(d => d.name).join(",");
              if (deptNames.length < 250) {
                for (let i = 2; i <= 100; i++) {
                  ws.getCell(`G${i}`).dataValidation = {
                    type: "list",
                    allowBlank: true,
                    formulae: [`"${deptNames}"`],
                    showErrorMessage: true,
                    errorTitle: "Invalid Department",
                    error: "Select from available departments or download reference list"
                  };
                }
              }
            }
          }
        }
      } catch (error) {
        console.warn("Could not add department dropdown:", error);
      }
      
      await exportAOAToExcel(data, "staff_template", "Staff");
    } else {
      const csv = data.map((row) => row.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "staff_template.csv");
    }
  };


  const downloadDepartments = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error("No tenant found");

      const { data: departments } = await supabase
        .from("departments")
        .select("name")
        .eq("tenant_id", profile.tenant_id);

      if (!departments || departments.length === 0) {
        toast({
          title: "No departments found",
          description: "Please create departments first",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["department_name"],
        ...departments.map((d) => [d.name]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "available_departments.csv");

      toast({
        title: "Reference Data Downloaded",
        description: `Downloaded ${departments.length} departments`,
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to download reference data",
        variant: "destructive",
      });
    }
  };

  const downloadRolesList = async () => {
    const roles = [
      ["role_code", "role_description", "notes"],
      ["teacher", "Teacher", "Can teach classes and subjects"],
      ["class_teacher", "Class Teacher", "Responsible for a specific class"],
      ["hod", "Head of Department", "Manages a department"],
      ["dos", "Director of Studies", "Oversees academic programs"],
      ["admin", "School Administrator", "Administrative staff"],
      ["principal", "Principal", "School principal"],
    ];

    const csv = roles.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    downloadBlob(blob, "available_roles.csv");

    toast({
      title: "Reference Data Downloaded",
      description: "Downloaded available staff roles",
    });
  };

  const downloadAvailableClasses = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error("No tenant found");

      const { data: classes } = await supabase
        .from("class_sections")
        .select("name, program:programs(name)")
        .eq("tenant_id", profile.tenant_id);

      if (!classes || classes.length === 0) {
        toast({
          title: "No classes found",
          description: "Please create classes first",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["class_name", "program"],
        ...classes.map((c) => [c.name, c.program?.name || "N/A"]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "available_classes.csv");

      toast({
        title: "Reference Data Downloaded",
        description: `Downloaded ${classes.length} classes`,
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to download reference data",
        variant: "destructive",
      });
    }
  };

  // Phase 3: Input Normalization Helper
  const normalizeGender = (input: string): string => {
    const normalized = input.toLowerCase().trim();
    if (["m", "male", "boy", "man"].includes(normalized)) return "male";
    if (["f", "female", "girl", "woman"].includes(normalized)) return "female";
    if (["o", "other", "non-binary", "nb", "prefer not to say"].includes(normalized)) 
      return "other";
    return normalized;
  };

  const validateRow = (row: ParsedStaff): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!row.full_name?.trim()) {
      errors.push({
        row: row.row,
        field: "full_name",
        message: "Full name is required",
      });
    }

    if (!row.email?.trim()) {
      errors.push({
        row: row.row,
        field: "email",
        message: "Email is required",
      });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
      errors.push({
        row: row.row,
        field: "email",
        message: "Invalid email format",
        value: row.email,
      });
    }

    if (!row.employee_number?.trim()) {
      errors.push({
        row: row.row,
        field: "employee_number",
        message: "Employee number is required",
      });
    }

    if (row.hire_date && !/^\d{4}-\d{2}-\d{2}$/.test(row.hire_date)) {
      errors.push({
        row: row.row,
        field: "hire_date",
        message: "Invalid date format (use YYYY-MM-DD)",
        value: row.hire_date,
      });
    }

    if (row.date_of_birth && !/^\d{4}-\d{2}-\d{2}$/.test(row.date_of_birth)) {
      errors.push({
        row: row.row,
        field: "date_of_birth",
        message: "Invalid date format (use YYYY-MM-DD)",
        value: row.date_of_birth,
      });
    }

    if (
      row.gender &&
      !["male", "female", "other"].includes(row.gender.toLowerCase())
    ) {
      errors.push({
        row: row.row,
        field: "gender",
        message: "Gender must be male, female, or other",
        value: row.gender,
      });
    }

    if (row.phone && !/^\+?[1-9]\d{1,14}$/.test(row.phone.replace(/\s/g, ""))) {
      errors.push({
        row: row.row,
        field: "phone",
        message: "Invalid phone number format",
        value: row.phone,
      });
    }

    return errors;
  };

  const parseCSV = (text: string): ParsedStaff[] => {
    const lines = text.split("\n").filter((line) => line.trim());
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());

    return lines.slice(1).map((line, index) => {
      const values = line.split(",");
      const row: ParsedStaff = {
        row: index + 2,
        full_name: "",
        email: "",
        phone: "",
        date_of_birth: "",
        gender: "",
        employee_number: "",
        department: "",
        specialization: "",
        qualification: "",
        hire_date: "",
        roles: "",
        class_teacher_for: "",
        hod_for: "",
        subjects_taught: "",
      };

      headers.forEach((header, i) => {
        const value = values[i]?.trim() || "";
        if (header in row) {
          (row as Record<string, string | number | undefined>)[header] = value;
        }
      });

      // Apply normalization
      if (row.gender) {
        row.gender = normalizeGender(row.gender);
      }

      return row;
    });
  };

  const parseExcel = async (file: File): Promise<ParsedStaff[]> => {
    const result = await readExcelFile(file);
    const jsonData = result.data;

    if (jsonData.length === 0) {
      throw new Error(
        "Excel file must contain headers and at least one data row"
      );
    }

    const parsed = jsonData.map(
      (rowData: Record<string, unknown>, index: number) => {
        const row: ParsedStaff = {
          row: index + 2,
          full_name: "",
          email: "",
          phone: "",
          date_of_birth: "",
          gender: "",
          employee_number: "",
          department: "",
          specialization: "",
          qualification: "",
          hire_date: "",
          roles: "",
          class_teacher_for: "",
          hod_for: "",
          subjects_taught: "",
        };

        // Map the Excel row data to our ParsedStaff structure
        if (rowData.full_name !== undefined)
          row.full_name = String(rowData.full_name).trim();
        if (rowData.email !== undefined)
          row.email = String(rowData.email).trim();
        if (rowData.phone !== undefined)
          row.phone = String(rowData.phone).trim();
        if (rowData.date_of_birth !== undefined)
          row.date_of_birth = String(rowData.date_of_birth).trim();
        if (rowData.gender !== undefined)
          row.gender = String(rowData.gender).trim();
        if (rowData.employee_number !== undefined)
          row.employee_number = String(rowData.employee_number).trim();
        if (rowData.department !== undefined)
          row.department = String(rowData.department).trim();
        if (rowData.specialization !== undefined)
          row.specialization = String(rowData.specialization).trim();
        if (rowData.qualification !== undefined)
          row.qualification = String(rowData.qualification).trim();
        if (rowData.hire_date !== undefined)
          row.hire_date = String(rowData.hire_date).trim();
        if (rowData.roles !== undefined)
          row.roles = String(rowData.roles).trim();
        if (rowData.class_teacher_for !== undefined)
          row.class_teacher_for = String(rowData.class_teacher_for).trim();
        if (rowData.hod_for !== undefined)
          row.hod_for = String(rowData.hod_for).trim();
        if (rowData.subjects_taught !== undefined)
          row.subjects_taught = String(rowData.subjects_taught).trim();

        // Apply normalization
        if (row.gender) {
          row.gender = normalizeGender(row.gender);
        }

        return row;
      }
    );

    return parsed;
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setParsedData([]);
    setValidationErrors([]);
    setImportResult(null);

    try {
      await Analytics.trackImportValidationStarted("staff", correlationId);

      let parsed: ParsedStaff[];

      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
        parsed = await parseExcel(file);
      } else if (file.name.endsWith(".csv")) {
        const text = await file.text();
        parsed = parseCSV(text);
      } else {
        throw new Error(
          "Unsupported file format. Please upload CSV or Excel files."
        );
      }

      setParsedData(parsed);

      const allErrors: ValidationError[] = [];
      parsed.forEach((row) => {
        const errors = validateRow(row);
        allErrors.push(...errors);
      });

      setValidationErrors(allErrors);

      if (allErrors.length === 0) {
        await Analytics.trackImportValidationSucceeded(
          "staff",
          parsed.length,
          correlationId
        );
        toast({
          title: "Validation Successful",
          description: `${parsed.length} staff members ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed(
          "staff",
          allErrors.length,
          correlationId
        );
        toast({
          title: "Validation Errors Found",
          description: `Found ${allErrors.length} errors in ${parsed.length} rows`,
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to parse file",
        variant: "destructive",
      });
    } finally {
      setIsValidating(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleImport = async () => {
    if (validationErrors.length > 0) {
      toast({
        title: "Cannot Import",
        description: "Please fix validation errors first",
        variant: "destructive",
      });
      return;
    }

    setIsImporting(true);
    setProgress(0);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) throw new Error("No tenant found");

      const result: ImportResult = {
        total: parsedData.length,
        successful: 0,
        failed: 0,
        errors: [],
      };

      for (let i = 0; i < parsedData.length; i++) {
        const staff = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          // Check for duplicate email
          const { data: existingEmail } = await supabase
            .from("profiles")
            .select("id")
            .eq("email", staff.email)
            .eq("tenant_id", profile.tenant_id)
            .maybeSingle();

          if (existingEmail) {
            result.errors.push({
              row: staff.row,
              field: "email",
              message: "Duplicate email",
              value: staff.email,
            });
            result.failed++;
            continue;
          }

          // Check for duplicate employee number
          const { data: existingEmpNo } = await supabase
            .from("staff")
            .select("id")
            .eq("employee_number", staff.employee_number)
            .maybeSingle();

          if (existingEmpNo) {
            result.errors.push({
              row: staff.row,
              field: "employee_number",
              message: "Duplicate employee number",
              value: staff.employee_number,
            });
            result.failed++;
            continue;
          }

          // Create profile
          const profileInsert: Record<string, unknown> = {
            id: crypto.randomUUID(), // Explicit UUID as fallback until DB default is applied
            full_name: staff.full_name,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          };
          if (staff.email) profileInsert.email = staff.email;
          if (staff.phone) profileInsert.phone = staff.phone;
          if (staff.date_of_birth)
            profileInsert.date_of_birth = staff.date_of_birth;
          if (staff.gender) profileInsert.gender = staff.gender;

          const { error: profileError, data: profileData } = await supabase
            .from("profiles")
            .insert([profileInsert])
            .select()
            .single();

          if (profileError) {
            console.error('[IMPORT DEBUG] Profile insert error:', {
              message: profileError.message,
              details: profileError.details,
              hint: profileError.hint,
              code: profileError.code,
              profileData: profileInsert
            });
            throw profileError;
          }
          if (!profileData) throw new Error("Failed to create profile");

          // Create staff record via API
          const { data: staffData } = await backendApi.post('/staff', {
            profile_id: profileData.id,
            employee_number: staff.employee_number,
            department: staff.department || null,
            specialization: staff.specialization || null,
            qualification: staff.qualification || null,
            hire_date: staff.hire_date || null,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          });

          if (!staffData) throw new Error("Failed to create staff record");

          // Assign roles if provided via API
          if (staff.roles && staff.roles.trim()) {
            const roleList = staff.roles
              .split(",")
              .map((r) => r.trim().toLowerCase())
              .filter((r) => r.length > 0);

            for (const role of roleList) {
              try {
                await backendApi.post('/user-roles', {
                  user_id: profileData.id,
                  role: role,
                  tenant_id: profile.tenant_id,
                  school_id: profile.school_id,
                });
              } catch (roleError) {
                // Log but don't fail the entire import
                console.warn(`Failed to assign role "${role}" to ${staff.full_name}:`, roleError);
              }
            }
          }

          // Assign as class teacher if provided
          if (staff.class_teacher_for && staff.class_teacher_for.trim()) {
            const { data: classSection } = await supabase
              .from("class_sections")
              .select("id")
              .eq("name", staff.class_teacher_for.trim())
              .eq("tenant_id", profile.tenant_id)
              .maybeSingle();

            if (classSection) {
              await supabase
                .from("class_sections")
                .update({ class_teacher_id: profileData.id })
                .eq("id", classSection.id);
            }
          }

          // Assign as HOD if provided
          if (staff.hod_for && staff.hod_for.trim()) {
            const { data: department } = await supabase
              .from("departments")
              .select("id")
              .eq("name", staff.hod_for.trim())
              .eq("tenant_id", profile.tenant_id)
              .maybeSingle();

            if (department) {
              await supabase
                .from("departments")
                .update({ hod_id: profileData.id })
                .eq("id", department.id);
            }
          }

          // Note: subjects_taught would require a teacher_subjects junction table
          // which may not exist yet. Skip for now or implement if table exists.

          result.successful++;
        } catch (error: unknown) {
          result.errors.push({
            row: staff.row,
            field: "import",
            message: error instanceof Error ? error.message : String(error),
          });
          result.failed++;
        }
      }

      setImportResult(result);

      await Analytics.trackImportCommitted(
        "staff",
        result.successful,
        result.failed,
        correlationId
      );

      if (result.successful > 0) {
        toast({
          title: "Import Complete",
          description: `Successfully imported ${result.successful} staff members`,
        });
        onComplete();
      }
    } catch (error: unknown) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
      setProgress(0);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Staff</CardTitle>
        <CardDescription>
          Upload a CSV or Excel file with staff information
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => downloadTemplate("csv")}>
            <DownloadIcon className="h-4 w-4 mr-2" />
            Download CSV Template
          </Button>
          <Button variant="outline" onClick={() => downloadTemplate("xlsx")}>
            <TableChartIcon className="h-4 w-4 mr-2" />
            Download Excel Template
          </Button>
          <Button variant="outline" onClick={downloadDepartments}>
            <DownloadIcon className="h-4 w-4 mr-2" />
            Download Departments
          </Button>
          <Button variant="outline" onClick={downloadRolesList}>
            <DownloadIcon className="h-4 w-4 mr-2" />
            Download Roles List
          </Button>
          <Button variant="outline" onClick={downloadAvailableClasses}>
            <DownloadIcon className="h-4 w-4 mr-2" />
            Download Available Classes
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isValidating || isImporting}
          >
            <UploadIcon className="h-4 w-4 mr-2" />
            Upload File
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={handleFileUpload}
            aria-label="Upload staff file"
          />
        </div>

        {isValidating && (
          <Alert>
            <CircularProgress className="h-4 w-4 animate-spin" />
            <AlertDescription>Validating file...</AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && !importResult && (
          <Alert>
            <DescriptionIcon className="h-4 w-4" />
            <AlertDescription>
              Parsed {parsedData.length} rows from file
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Alert variant="destructive">
            <ErrorIcon className="h-4 w-4" />
            <AlertDescription>
              Found {validationErrors.length} validation errors. Please fix them
              before importing.
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Validation Errors</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Field</TableHead>
                      <TableHead>Error</TableHead>
                      <TableHead>Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validationErrors.map((error) => (
                      <TableRow
                        key={`error-${error.row}-${
                          error.field
                        }-${error.message.slice(0, 20)}`}
                      >
                        <TableCell>{error.row}</TableCell>
                        <TableCell className="font-mono text-sm">
                          {error.field}
                        </TableCell>
                        <TableCell>{error.message}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {error.value || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {parsedData.length > 0 &&
          validationErrors.length === 0 &&
          !importResult && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Preview ({parsedData.length} staff members)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Employee #</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Hire Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedData.slice(0, 10).map((staff) => (
                        <TableRow key={staff.row}>
                          <TableCell>{staff.full_name}</TableCell>
                          <TableCell>{staff.email}</TableCell>
                          <TableCell>{staff.employee_number}</TableCell>
                          <TableCell>{staff.department}</TableCell>
                          <TableCell>{staff.hire_date}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {parsedData.length > 10 && (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      Showing first 10 of {parsedData.length} staff members
                    </p>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          )}

        {isImporting && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-center text-muted-foreground">
              Importing... {Math.round(progress)}%
            </p>
          </div>
        )}

        {importResult && (
          <Alert
            variant={importResult.failed === 0 ? "success" : "destructive"}
          >
            {importResult.failed === 0 ? (
              <CheckCircleIcon className="h-4 w-4" />
            ) : (
              <CancelIcon className="h-4 w-4" />
            )}
            <AlertDescription>
              Import complete: {importResult.successful} successful,{" "}
              {importResult.failed} failed
              {importResult.errors.length > 0 && (
                <div className="mt-2 text-xs space-y-1">
                  {importResult.errors.slice(0, 3).map((error, idx) => (
                    <div key={`staff-error-${error.row}-${idx}`}>
                      Row {error.row}: {error.message}
                    </div>
                  ))}
                  {importResult.errors.length > 3 && (
                    <div>
                      ...and {importResult.errors.length - 3} more errors
                    </div>
                  )}
                </div>
              )}
            </AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 &&
          validationErrors.length === 0 &&
          !importResult && (
            <div className="flex justify-end">
              <Button onClick={handleImport} disabled={isImporting}>
                {isImporting && (
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                )}
                Import {parsedData.length} Staff Members
              </Button>
            </div>
          )}
      </CardContent>
    </Card>
  );
}
