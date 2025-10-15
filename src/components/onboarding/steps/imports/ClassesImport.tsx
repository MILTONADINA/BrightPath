import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Download, Upload, AlertCircle, CheckCircle2, FileSpreadsheet, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import * as XLSX from 'xlsx';

interface ClassesImportProps {
  onComplete: () => void;
  correlationId: string;
}

interface ParsedClass {
  name: string;
  program: string;
  capacity?: number;
  academic_year?: string;
}

export function ClassesImport({ onComplete, correlationId }: ClassesImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState<ParsedClass[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const downloadCSVTemplate = () => {
    const csv = `name,program,capacity,academic_year
Form 1A,Form 1,40,2024
Form 2B,Form 2,38,2024
Form 3C,Form 3,35,2024`;
    
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "classes_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadExcelTemplate = () => {
    const data = [
      ["name", "program", "capacity", "academic_year"],
      ["Form 1A", "Form 1", 40, "2024"],
      ["Form 2B", "Form 2", 38, "2024"],
      ["Form 3C", "Form 3", 35, "2024"]
    ];

    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Classes");
    XLSX.writeFile(wb, "classes_template.xlsx");
  };

  const parseCSV = (text: string): ParsedClass[] => {
    const lines = text.trim().split("\n");
    const headers = lines[0].split(",").map(h => h.trim());
    
    return lines.slice(1).map(line => {
      const values = line.split(",").map(v => v.trim());
      const obj: any = {};
      headers.forEach((header, index) => {
        obj[header] = values[index] || "";
      });
      return obj;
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
          const jsonData = XLSX.utils.sheet_to_json(firstSheet) as ParsedClass[];
          resolve(jsonData);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsArrayBuffer(file);
    });
  };

  const validateClass = (classData: ParsedClass): string[] => {
    const errors: string[] = [];
    
    if (!classData.name?.trim()) {
      errors.push("Class name is required");
    }
    
    if (!classData.program?.trim()) {
      errors.push("Program is required");
    }
    
    if (classData.capacity && isNaN(Number(classData.capacity))) {
      errors.push("Capacity must be a number");
    }
    
    return errors;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = event.target.files?.[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    setErrors([]);
    setPreview([]);

    try {
      let parsed: ParsedClass[];
      
      if (uploadedFile.name.endsWith('.csv')) {
        const text = await uploadedFile.text();
        parsed = parseCSV(text);
      } else if (uploadedFile.name.endsWith('.xlsx') || uploadedFile.name.endsWith('.xls')) {
        parsed = await parseExcel(uploadedFile);
      } else {
        toast.error("Unsupported file format. Please use CSV or Excel files.");
        return;
      }

      const validationErrors: string[] = [];
      parsed.forEach((classData, index) => {
        const classErrors = validateClass(classData);
        if (classErrors.length > 0) {
          validationErrors.push(`Row ${index + 2}: ${classErrors.join(", ")}`);
        }
      });

      if (validationErrors.length > 0) {
        setErrors(validationErrors);
        return;
      }

      setPreview(parsed);
      toast.success(`Loaded ${parsed.length} classes for preview`);
    } catch (error) {
      console.error("Error parsing file:", error);
      toast.error("Failed to parse file");
    }
  };

  const handleImport = async () => {
    if (preview.length === 0) {
      toast.error("No data to import");
      return;
    }

    setImporting(true);
    setProgress(0);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Profile not found");
      }

      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < preview.length; i++) {
        const classData = preview[i];
        
        try {
          // Get program ID
          // @ts-ignore - Supabase type inference issue
          const programQuery = await supabase
            .from("programs")
            .select("id")
            .eq("name", classData.program)
            .eq("tenant_id", profile.tenant_id)
            .maybeSingle();

          if (!programQuery.data) {
            console.warn(`Program ${classData.program} not found, skipping class ${classData.name}`);
            failCount++;
            continue;
          }

          const programId = programQuery.data.id;

          // Check for duplicate class name
          // @ts-ignore - Supabase type inference issue
          const existingQuery = await supabase
            .from("class_sections")
            .select("id")
            .eq("name", classData.name)
            .eq("program_id", programId)
            .maybeSingle();

          if (existingQuery.data) {
            console.warn(`Class ${classData.name} already exists, skipping`);
            failCount++;
            continue;
          }

          // Get academic year ID if provided
          let academicYearId: string | null = null;
          if (classData.academic_year) {
            // @ts-ignore - Supabase type inference issue
            const yearQuery = await supabase
              .from("academic_years")
              .select("id")
              .eq("name", classData.academic_year)
              .eq("tenant_id", profile.tenant_id)
              .maybeSingle();
            
            academicYearId = yearQuery.data?.id || null;
          }

          // Insert class
          await supabase.from("class_sections").insert({
            name: classData.name,
            program_id: programId,
            capacity: classData.capacity ? Number(classData.capacity) : null,
            academic_year_id: academicYearId,
          });

          successCount++;
        } catch (error) {
          console.error(`Failed to import class ${classData.name}:`, error);
          failCount++;
        }

        setProgress(((i + 1) / preview.length) * 100);
      }

      if (successCount > 0) {
        toast.success(`Successfully imported ${successCount} classes`);
        onComplete();
      }

      if (failCount > 0) {
        toast.warning(`${failCount} classes failed or were skipped (duplicates)`);
      }

      setPreview([]);
      setFile(null);
    } catch (error) {
      console.error("Import error:", error);
      toast.error("Failed to import classes");
    } finally {
      setImporting(false);
      setProgress(0);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Classes</CardTitle>
        <CardDescription>
          Upload a CSV or Excel file with class information
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={downloadCSVTemplate}>
            <FileText className="h-4 w-4 mr-2" />
            Download CSV Template
          </Button>
          <Button variant="outline" size="sm" onClick={downloadExcelTemplate}>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Download Excel Template
          </Button>
        </div>

        <div className="border-2 border-dashed rounded-lg p-6 text-center">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
            id="classes-file-upload"
            disabled={importing}
          />
          <label
            htmlFor="classes-file-upload"
            className="cursor-pointer flex flex-col items-center gap-2"
          >
            <Upload className="h-8 w-8 text-muted-foreground" />
            <div className="text-sm">
              <span className="font-medium text-primary">Click to upload</span> or drag and drop
            </div>
            <div className="text-xs text-muted-foreground">CSV or Excel (XLSX, XLS)</div>
          </label>
          {file && (
            <div className="mt-2 text-sm text-muted-foreground">
              Selected: {file.name}
            </div>
          )}
        </div>

        {errors.length > 0 && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <div className="font-medium mb-1">Validation Errors:</div>
              <ul className="list-disc list-inside text-xs space-y-1">
                {errors.slice(0, 5).map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
                {errors.length > 5 && (
                  <li>...and {errors.length - 5} more errors</li>
                )}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {preview.length > 0 && (
          <div className="space-y-4">
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>
                Ready to import {preview.length} classes
              </AlertDescription>
            </Alert>

            <div className="border rounded-lg overflow-hidden">
              <div className="max-h-48 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-2 font-medium">Name</th>
                      <th className="text-left p-2 font-medium">Program</th>
                      <th className="text-left p-2 font-medium">Capacity</th>
                      <th className="text-left p-2 font-medium">Year</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 10).map((classData, index) => (
                      <tr key={index} className="border-t">
                        <td className="p-2">{classData.name}</td>
                        <td className="p-2">{classData.program}</td>
                        <td className="p-2">{classData.capacity || "-"}</td>
                        <td className="p-2">{classData.academic_year || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.length > 10 && (
                <div className="p-2 text-xs text-muted-foreground bg-muted text-center">
                  Showing 10 of {preview.length} classes
                </div>
              )}
            </div>

            <Button
              onClick={handleImport}
              disabled={importing}
              className="w-full"
            >
              {importing ? "Importing..." : `Import ${preview.length} Classes`}
            </Button>

            {importing && (
              <div className="space-y-2">
                <Progress value={progress} />
                <p className="text-sm text-center text-muted-foreground">
                  {Math.round(progress)}% complete
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
