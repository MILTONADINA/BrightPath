import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Analytics } from "@/lib/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Loader2, Upload, Download, CheckCircle2, XCircle, AlertCircle, FileText, FileSpreadsheet } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import * as XLSX from 'xlsx';

interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

interface ClassesImportProps {
  onComplete: () => void;
  correlationId: string;
}

interface ParsedClass {
  row: number;
  name: string;
  program: string;
  capacity?: number;
  academic_year?: string;
}

interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}

export function ClassesImport({ onComplete, correlationId }: ClassesImportProps) {
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedClass[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = (format: 'csv' | 'xlsx' = 'csv') => {
    const data = [
      ['name', 'program', 'capacity', 'academic_year'],
      ['Form 1A', 'Form 1', 40, '2024'],
      ['Form 2B', 'Form 2', 38, '2024'],
      ['Form 3C', 'Form 3', 35, '2024']
    ];

    if (format === 'xlsx') {
      const ws = XLSX.utils.aoa_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Classes');
      XLSX.writeFile(wb, 'classes_template.xlsx');
    } else {
      const csv = data.map(row => row.join(',')).join('\n');
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "classes_template.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const validateRow = (row: ParsedClass): ValidationError[] => {
    const errors: ValidationError[] = [];

    if (!row.name?.trim()) {
      errors.push({ row: row.row, field: "name", message: "Class name is required" });
    }

    if (!row.program?.trim()) {
      errors.push({ row: row.row, field: "program", message: "Program is required" });
    }

    if (row.capacity && isNaN(Number(row.capacity))) {
      errors.push({ row: row.row, field: "capacity", message: "Capacity must be a number", value: String(row.capacity) });
    }

    return errors;
  };

  const parseCSV = (text: string): ParsedClass[] => {
    const lines = text.split("\n").filter((line) => line.trim());
    // Detect delimiter: check if first line has tabs or commas
    const delimiter = lines[0].includes('\t') ? '\t' : ',';
    const headers = lines[0].split(delimiter).map((h) => h.trim().toLowerCase());

    return lines.slice(1).map((line, index) => {
      const values = line.split(delimiter);
      const row: ParsedClass = {
        row: index + 2,
        name: '',
        program: '',
        capacity: undefined,
        academic_year: undefined,
      };

      headers.forEach((header, i) => {
        const value = values[i]?.trim() || "";
        if (header === 'capacity' && value) {
          row.capacity = parseInt(value) || undefined;
        } else if (header in row) {
          (row as Record<string, string | number | undefined>)[header] = value;
        }
      });

      return row;
    });
  };

  const parseExcel = (file: File): Promise<ParsedClass[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 }) as (string | number | boolean | null)[][];

          if (jsonData.length < 2) {
            reject(new Error('Excel file must contain headers and at least one data row'));
            return;
          }

          const headers = jsonData[0].map((h: unknown) => String(h).trim().toLowerCase());
          const parsed = jsonData.slice(1).map((values: unknown[], index: number) => {
            const row: ParsedClass = {
              row: index + 2,
              name: '',
              program: '',
              capacity: undefined,
              academic_year: undefined,
            };
            headers.forEach((header: string, i: number) => {
              const value = values[i] ? String(values[i]).trim() : "";
              if (header === 'capacity' && value) {
                row.capacity = parseInt(value) || undefined;
              } else if (header in row) {
                (row as Record<string, string | number | undefined>)[header] = value;
              }
            });
            return row;
          });

          resolve(parsed);
        } catch (error: unknown) {
          reject(new Error(`Failed to parse Excel file: ${(error instanceof Error ? error.message : String(error))}`));
        }
      };

      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsValidating(true);
    setParsedData([]);
    setValidationErrors([]);
    setImportResult(null);

    try {
      await Analytics.trackImportValidationStarted("classes", correlationId);

      let parsed: ParsedClass[];

      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        parsed = await parseExcel(file);
      } else if (file.name.endsWith('.csv')) {
        const text = await file.text();
        parsed = parseCSV(text);
      } else {
        throw new Error('Unsupported file format. Please upload CSV or Excel files.');
      }

      setParsedData(parsed);

      const allErrors: ValidationError[] = [];
      parsed.forEach((row) => {
        const errors = validateRow(row);
        allErrors.push(...errors);
      });

      setValidationErrors(allErrors);

      if (allErrors.length === 0) {
        await Analytics.trackImportValidationSucceeded("classes", parsed.length, correlationId);
        toast({
          title: "Validation Successful",
          description: `${parsed.length} classes ready to import`,
        });
      } else {
        await Analytics.trackImportValidationFailed("classes", allErrors.length, correlationId);
        toast({
          title: "Validation Errors Found",
          description: `Found ${allErrors.length} errors in ${parsed.length} rows`,
          variant: "destructive",
        });
      }
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to parse file",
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
      const { data: { user } } = await supabase.auth.getUser();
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
        const classData = parsedData[i];
        setProgress(((i + 1) / parsedData.length) * 100);

        try {
          // Get program ID
          const programQuery = await supabase
            .from("programs")
            .select("id")
            .eq("name", classData.program)
            .eq("school_id", profile.school_id as string)
            .maybeSingle();

          if (!programQuery.data) {
            result.errors.push({
              row: classData.row,
              field: "program",
              message: "Program not found",
              value: classData.program,
            });
            result.failed++;
            continue;
          }

          const programId = programQuery.data.id;

          // Check for duplicate class name
          const existingQuery = await supabase
            .from("class_sections")
            .select("id")
            .eq("name", classData.name)
            .eq("program_id", programId)
            .maybeSingle();

          if (existingQuery.data) {
            result.errors.push({
              row: classData.row,
              field: "name",
              message: "Duplicate class name",
              value: classData.name,
            });
            result.failed++;
            continue;
          }

          // Get academic year ID if provided
          let academicYearId: string | null = null;
          if (classData.academic_year) {
            const yearQuery = await supabase
              .from("academic_years")
              .select("id")
              .eq("name", classData.academic_year)
              .eq("tenant_id", profile.tenant_id)
              .maybeSingle();

            academicYearId = yearQuery.data?.id || null;
          }

          // Insert class
          const { error: insertError } = await supabase.from("class_sections").insert({
            name: classData.name,
            program_id: programId,
            capacity: classData.capacity ? Number(classData.capacity) : null,
            academic_year_id: academicYearId,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          });

          if (insertError) throw insertError;

          result.successful++;
        } catch (error: unknown) {
          result.errors.push({
            row: classData.row,
            field: "import",
            message: (error instanceof Error ? error.message : String(error)),
          });
          result.failed++;
        }
      }

      setImportResult(result);

      await Analytics.trackImportCommitted(
        "classes",
        result.successful,
        result.failed,
        correlationId
      );

      if (result.successful > 0) {
        toast({
          title: "Import Complete",
          description: `Successfully imported ${result.successful} classes`,
        });
        onComplete();
      }
    } catch (error: unknown) {
      toast({
        title: "Import Failed",
        description: (error instanceof Error ? error.message : String(error)),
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
        <CardTitle>Import Class Sections</CardTitle>
        <CardDescription>
          Upload CSV or Excel file with class sections/student groups (e.g., "Form 1A", "Grade 10B")
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => downloadTemplate('csv')}>
            <Download className="h-4 w-4 mr-2" />
            Download CSV Template
          </Button>
          <Button variant="outline" onClick={() => downloadTemplate('xlsx')}>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Download Excel Template
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isValidating || isImporting}
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload File
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={handleFileUpload}
            aria-label="Upload classes file"
          />
        </div>

        {isValidating && (
          <Alert>
            <Loader2 className="h-4 w-4 animate-spin" />
            <AlertDescription>Validating file...</AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && !importResult && (
          <Alert>
            <FileText className="h-4 w-4" />
            <AlertDescription>
              Parsed {parsedData.length} rows from file
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Found {validationErrors.length} validation errors. Please fix them before importing.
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
                    {validationErrors.map((error, index) => (
                      <TableRow key={index}>
                        <TableCell>{error.row}</TableCell>
                        <TableCell className="font-mono text-sm">{error.field}</TableCell>
                        <TableCell>{error.message}</TableCell>
                        <TableCell className="text-muted-foreground">{error.value || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {parsedData.length > 0 && validationErrors.length === 0 && !importResult && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Preview ({parsedData.length} classes)</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Capacity</TableHead>
                      <TableHead>Academic Year</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedData.slice(0, 10).map((classData) => (
                      <TableRow key={classData.row}>
                        <TableCell>{classData.name}</TableCell>
                        <TableCell>{classData.program}</TableCell>
                        <TableCell>{classData.capacity || "-"}</TableCell>
                        <TableCell>{classData.academic_year || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {parsedData.length > 10 && (
                  <p className="text-sm text-muted-foreground text-center py-2">
                    Showing first 10 of {parsedData.length} classes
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
          <Alert variant={importResult.failed === 0 ? "success" : "destructive"}>
            {importResult.failed === 0 ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            <AlertDescription>
              Import complete: {importResult.successful} successful, {importResult.failed} failed
              {importResult.errors.length > 0 && (
                <div className="mt-2 text-xs space-y-1">
                  {importResult.errors.slice(0, 3).map((error, idx) => (
                    <div key={idx}>Row {error.row}: {error.message}</div>
                  ))}
                  {importResult.errors.length > 3 && (
                    <div>...and {importResult.errors.length - 3} more errors</div>
                  )}
                </div>
              )}
            </AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && validationErrors.length === 0 && !importResult && (
          <div className="flex justify-end">
            <Button onClick={handleImport} disabled={isImporting}>
              {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Import {parsedData.length} Classes
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
