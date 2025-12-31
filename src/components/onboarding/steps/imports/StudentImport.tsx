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
import { Database } from "@/integrations/supabase/types";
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

interface ParsedStudent {
  row: number;
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  admission_number: string;
  admission_date: string;
  class_name?: string; // NEW: Assign student to class
  guardian_name: string;
  guardian_phone: string;
  guardian_email: string;
  guardian_relationship: string;
  medical_info?: string;
}

interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function StudentImport({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedStudent[]>([]);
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
        "admission_number",
        "admission_date",
        "class_name",
        "guardian_name",
        "guardian_phone",
        "guardian_email",
        "guardian_relationship",
        "medical_info",
      ],
      [
        "John Doe",
        "john.doe@example.com",
        "+254700000001",
        "2005-03-15",
        "male",
        "STD001",
        "2024-01-10",
        "Form 1A",
        "Jane Doe",
        "+254700000002",
        "jane.doe@example.com",
        "mother",
        "No known allergies",
      ],
      [
        "Mary Smith",
        "mary.smith@example.com",
        "+254700000003",
        "2006-07-22",
        "female",
        "STD002",
        "2024-01-10",
        "Form 1A",
        "Robert Smith",
        "+254700000004",
        "robert.smith@example.com",
        "father",
        "Asthmatic",
      ],
    ];

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Students");
      
      // Add headers
      ws.addRow(data[0]);
      
      // Add sample data
      data.slice(1).forEach(row => ws.addRow(row));
      
      // Add dropdown validation for gender (column E, index 5)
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
      
      // Add dropdown for guardian_relationship (column L, index 12)
      for (let i = 2; i <= 100; i++) {
        ws.getCell(`L${i}`).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: ['"mother,father,guardian,grandmother,grandfather,aunt,uncle,other"'],
          showErrorMessage: true,
          errorTitle: "Invalid Relationship",
          error: "Please select a valid guardian relationship"
        };
      }
      
      // Try to add dropdown for class_name (column H, index 8) from database
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("tenant_id")
            .eq("id", user.id)
            .single();
          
          if (profile?.tenant_id) {
            const { data: classes } = await supabase
              .from("class_sections")
              .select("name")
              .eq("tenant_id", profile.tenant_id);
            
            if (classes && classes.length > 0) {
              const classNames = classes.map(c => c.name).join(",");
              if (classNames.length < 250) {
                for (let i = 2; i <= 100; i++) {
                  ws.getCell(`H${i}`).dataValidation = {
                    type: "list",
                    allowBlank: true,
                    formulae: [`"${classNames}"`],
                    showErrorMessage: true,
                    errorTitle: "Invalid Class",
                    error: "Select from available classes or download reference list"
                  };
                }
              }
            }
          }
        }
      } catch (error) {
        console.warn("Could not add class dropdown:", error);
      }
      
      await exportAOAToExcel(data, "students_template", "Students");
    } else {
      const csv = data.map((row) => row.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "students_template.csv");
    }
  };


  const downloadReferenceData = async () => {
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
          description: "Please create classes first before importing students",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["class_name", "program"],
        ...classes.map((c) => [
          c.name,
          c.program?.name || "N/A",
        ]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      downloadBlob(blob, "available_classes.csv");

      toast({
        title: "Reference Data Downloaded",
        description: `Downloaded ${classes.length} available classes`,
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

  // Phase 3: Input Normalization Helpers
  const normalizeGender = (input: string): string => {
    const normalized = input.toLowerCase().trim();
    
    // Male variants
    if (["m", "male", "boy", "man"].includes(normalized)) return "male";
    
    // Female variants
    if (["f", "female", "girl", "woman"].includes(normalized)) return "female";
    
    // Other variants
    if (["o", "other", "non-binary", "nb", "prefer not to say"].includes(normalized)) 
      return "other";
    
    return normalized; // Return as-is if no match
  };

  const normalizeGuardianRelationship = (input: string): string => {
    const normalized = input.toLowerCase().trim();
    
    // Mother variants
    if (["mom", "mother", "mum", "mama", "ma"].includes(normalized)) return "mother";
    
    // Father variants
    if (["dad", "father", "papa", "pa"].includes(normalized)) return "father";
    
    // Grandmother variants
    if (["grandma", "grandmother", "nana", "granny"].includes(normalized)) return "grandmother";
    
    // Grandfather variants
    if (["grandpa", "grandfather", "gramps"].includes(normalized)) return "grandfather";
    
    return normalized; // Return as-is
  };

  const validateRow = (row: ParsedStudent): ValidationError[] => {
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

    if (!row.admission_number?.trim()) {
      errors.push({
        row: row.row,
        field: "admission_number",
        message: "Admission number is required",
      });
    }

    if (!row.date_of_birth) {
      errors.push({
        row: row.row,
        field: "date_of_birth",
        message: "Date of birth is required",
      });
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date_of_birth)) {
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

    if (
      row.guardian_email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.guardian_email)
    ) {
      errors.push({
        row: row.row,
        field: "guardian_email",
        message: "Invalid guardian email format",
        value: row.guardian_email,
      });
    }

    return errors;
  };

  const parseCSV = (text: string): ParsedStudent[] => {
    const lines = text.split("\n").filter((line) => line.trim());
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());

    return lines.slice(1).map((line, index) => {
      const values = line.split(",");
      const row: ParsedStudent = {
        row: index + 2, // +2 because row 1 is headers and we're 0-indexed
        full_name: "",
        email: "",
        phone: "",
        date_of_birth: "",
        gender: "",
        admission_number: "",
        admission_date: "",
        class_name: "",
        guardian_name: "",
        guardian_phone: "",
        guardian_email: "",
        guardian_relationship: "",
        medical_info: "",
      };

      headers.forEach((header, i) => {
        const value = values[i]?.trim() || "";
        if (header in row && header !== "row") {
          (row as unknown as Record<string, string>)[header] = value;
        }
      });

      // Apply normalization
      if (row.gender) {
        row.gender = normalizeGender(row.gender);
      }
      if (row.guardian_relationship) {
        row.guardian_relationship = normalizeGuardianRelationship(row.guardian_relationship);
      }

      return row;
    });
  };

  const parseExcel = async (file: File): Promise<ParsedStudent[]> => {
    try {
      const result = await readExcelFile(file);
      const jsonData = result.data;

      if (jsonData.length === 0) {
        throw new Error(
          "Excel file must contain headers and at least one data row"
        );
      }

      const parsed = jsonData.map((rowData, index) => {
        const row: ParsedStudent = {
          row: index + 2,
          full_name: "",
          email: "",
          phone: "",
          date_of_birth: "",
          gender: "",
          admission_number: "",
          admission_date: "",
          class_name: "",
          guardian_name: "",
          guardian_phone: "",
          guardian_email: "",
          guardian_relationship: "",
          medical_info: "",
        };

        // Map the Excel row data to our ParsedStudent structure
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
        if (rowData.admission_number !== undefined)
          row.admission_number = String(rowData.admission_number).trim();
        if (rowData.admission_date !== undefined)
          row.admission_date = String(rowData.admission_date).trim();
        if (rowData.class_name !== undefined)
          row.class_name = String(rowData.class_name).trim();
        if (rowData.guardian_name !== undefined)
          row.guardian_name = String(rowData.guardian_name).trim();
        if (rowData.guardian_phone !== undefined)
          row.guardian_phone = String(rowData.guardian_phone).trim();
        if (rowData.guardian_email !== undefined)
          row.guardian_email = String(rowData.guardian_email).trim();
        if (rowData.guardian_relationship !== undefined)
          row.guardian_relationship = String(
            rowData.guardian_relationship
          ).trim();
        if (rowData.medical_info !== undefined)
          row.medical_info = String(rowData.medical_info).trim();

        // Apply normalization
        if (row.gender) {
          row.gender = normalizeGender(row.gender);
        }
        if (row.guardian_relationship) {
          row.guardian_relationship = normalizeGuardianRelationship(row.guardian_relationship);
        }

        return row;
      });

      return parsed;
    } catch (error: unknown) {
      throw new Error(
        `Failed to parse Excel file: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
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
      await Analytics.trackImportValidationStarted("students", correlationId);

      let parsed: ParsedStudent[];

      // Check file type and parse accordingly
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

      // Validate all rows
      const allErrors: ValidationError[] = [];
      parsed.forEach((row) => {
        const errors = validateRow(row);
        allErrors.push(...errors);
      });

      setValidationErrors(allErrors);

      if (allErrors.length === 0) {
        await Analytics.trackImportValidationSucceeded(
          "students",
          parsed.length,
          correlationId
        );
        toast({
          title: "Validation Successful",
          description: `${parsed.length} students ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed(
          "students",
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
        const student = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          // Check for duplicate admission number
          const { data: existing } = await supabase
            .from("students")
            .select("id")
            .eq("admission_number", student.admission_number)
            .maybeSingle();

          if (existing) {
            result.errors.push({
              row: student.row,
              field: "admission_number",
              message: "Duplicate admission number",
              value: student.admission_number,
            });
            result.failed++;
            continue;
          }

          // Create profile and student
          const profileInsert: Database["public"]["Tables"]["profiles"]["Insert"] =
            {
              id: crypto.randomUUID(),
              full_name: student.full_name,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
              // Optional fields
              email: student.email || null,
              phone: student.phone || null,
              date_of_birth: student.date_of_birth || null,
              gender: student.gender || null,
            };

          const { error: profileError, data: profileData } = await supabase
            .from("profiles")
            .insert([profileInsert])
            .select()
            .single();

          if (profileError) {
            console.error('[IMPORT DEBUG] Student profile insert error:', {
              message: profileError.message,
              details: profileError.details,
              hint: profileError.hint,
              code: profileError.code,
              profileData: profileInsert
            });
            throw profileError;
          }
          if (!profileData) throw new Error("Failed to create profile");

          const { error: studentError } = await supabase
            .from("students")
            .insert({
              profile_id: profileData.id,
              admission_number: student.admission_number,
              admission_date: student.admission_date || null,
              status: "active",
              guardian_name: student.guardian_name || null,
              guardian_phone: student.guardian_phone || null,
              guardian_email: student.guardian_email || null,
              guardian_relationship: student.guardian_relationship || null,
              medical_info: student.medical_info || null,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
            });

          if (studentError) {
            console.error('[IMPORT DEBUG] Student record insert error:', {
              message: studentError.message,
              details: studentError.details,
              hint: studentError.hint,
              code: studentError.code
            });
            throw studentError;
          }

          // Assign to class if provided
          if (student.class_name && student.class_name.trim()) {
            const { data: classSection } = await supabase
              .from("class_sections")
              .select("id")
              .eq("name", student.class_name.trim())
              .eq("tenant_id", profile.tenant_id)
              .maybeSingle();

            if (classSection) {
              await supabase
                .from("students")
                .update({ class_section_id: classSection.id })
                .eq("profile_id", profileData.id);
            }
          }

          result.successful++;
        } catch (error: unknown) {
          result.errors.push({
            row: student.row,
            field: "import",
            message: error instanceof Error ? error.message : String(error),
          });
          result.failed++;
        }
      }

      setImportResult(result);

      await Analytics.trackImportCommitted(
        "students",
        result.successful,
        result.failed,
        correlationId
      );

      if (result.successful > 0) {
        toast({
          title: "Import Complete",
          description: `Successfully imported ${result.successful} students`,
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
        <CardTitle>Import Students</CardTitle>
        <CardDescription>
          Upload a CSV or Excel file with student information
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
          <Button variant="outline" onClick={downloadReferenceData}>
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
            aria-label="Upload students file"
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
              Parsed {parsedData.length} rows from CSV file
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
                  Preview ({parsedData.length} students)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Admission #</TableHead>
                        <TableHead>DOB</TableHead>
                        <TableHead>Guardian</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedData.slice(0, 10).map((student) => (
                        <TableRow key={student.row}>
                          <TableCell>{student.full_name}</TableCell>
                          <TableCell>{student.email}</TableCell>
                          <TableCell>{student.admission_number}</TableCell>
                          <TableCell>{student.date_of_birth}</TableCell>
                          <TableCell>{student.guardian_name}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {parsedData.length > 10 && (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      Showing first 10 of {parsedData.length} students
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
                    <div key={`student-error-${error.row}-${idx}`}>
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
                Import {parsedData.length} Students
              </Button>
            </div>
          )}
      </CardContent>
    </Card>
  );
}
