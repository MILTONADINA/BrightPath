import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { readExcelFile, exportToExcel } from "@/lib/excel-utils";
import { toast } from "@/hooks/use-toast";

interface ImportError {
  row: number;
  field: string;
  value: unknown;
  message: string;
  suggestion: string;
}

interface ValidationResult {
  valid: boolean;
  errors: ImportError[];
  warnings: ImportError[];
  data: unknown[];
}

interface GradeImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assessmentId: string;
  totalMarks: number;
  passingMarks: number | null;
  students: Array<{
    id: string;
    name: string;
    admissionNumber: string;
  }>;
  onImportSuccess: (grades: unknown[]) => void;
}

export function GradeImportDialog({
  open,
  onOpenChange,
  assessmentId,
  totalMarks,
  passingMarks: _passingMarks,
  students,
  onImportSuccess,
}: GradeImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [validationResult, setValidationResult] =
    useState<ValidationResult | null>(null);
  const [progress, setProgress] = useState(0);

  const cleanString = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    return String(value)
      .trim()
      .replace(/\s+/g, " ") // Replace multiple spaces with single space
      .replace(/[^\w\s-]/g, ""); // Remove special characters except hyphens
  };

  const capitalizeName = (name: string): string => {
    return name
      .toLowerCase()
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const validateGrades = (
    data: Record<string, unknown>[]
  ): ValidationResult => {
    const errors: ImportError[] = [];
    const warnings: ImportError[] = [];
    const validData: unknown[] = [];

    data.forEach((row, index) => {
      const rowNumber = index + 2; // +2 because Excel rows start at 1 and we have header

      // Clean and validate admission number
      const admissionNumber = cleanString(
        row["Admission Number"] ||
          row["admission_number"] ||
          row["AdmissionNumber"]
      );
      if (!admissionNumber) {
        errors.push({
          row: rowNumber,
          field: "Admission Number",
          value: row["Admission Number"],
          message: "Admission number is required",
          suggestion:
            "Please provide a valid admission number in column 'Admission Number'",
        });
        return;
      }

      // Find student by admission number
      const student = students.find(
        (s) => s.admissionNumber.toLowerCase() === admissionNumber.toLowerCase()
      );

      if (!student) {
        errors.push({
          row: rowNumber,
          field: "Admission Number",
          value: admissionNumber,
          message: "Student not found",
          suggestion: `No student with admission number '${admissionNumber}' found in this class. Please check the admission number.`,
        });
        return;
      }

      // Clean and validate score
      const scoreValue =
        row["Score"] || row["score"] || row["Marks"] || row["marks"];
      if (
        scoreValue === null ||
        scoreValue === undefined ||
        scoreValue === ""
      ) {
        warnings.push({
          row: rowNumber,
          field: "Score",
          value: scoreValue,
          message: "Score is empty",
          suggestion:
            "This student will be skipped. Add a score if you want to import their grade.",
        });
        return;
      }

      const score = parseFloat(String(scoreValue).trim());
      if (isNaN(score)) {
        errors.push({
          row: rowNumber,
          field: "Score",
          value: scoreValue,
          message: "Invalid score format",
          suggestion: `'${scoreValue}' is not a valid number. Please enter a numeric score (e.g., 85 or 85.5).`,
        });
        return;
      }

      if (score < 0) {
        errors.push({
          row: rowNumber,
          field: "Score",
          value: score,
          message: "Score cannot be negative",
          suggestion: `Score ${score} is negative. Please enter a score of 0 or higher.`,
        });
        return;
      }

      if (score > totalMarks) {
        errors.push({
          row: rowNumber,
          field: "Score",
          value: score,
          message: "Score exceeds total marks",
          suggestion: `Score ${score} is greater than the maximum ${totalMarks} marks. Please enter a score between 0 and ${totalMarks}.`,
        });
        return;
      }

      // Clean and capitalize remarks
      const rawRemarks =
        row["Remarks"] ||
        row["remarks"] ||
        row["Comments"] ||
        row["comments"] ||
        "";
      const remarks = cleanString(rawRemarks);
      const capitalizedRemarks = remarks
        ? remarks.charAt(0).toUpperCase() + remarks.slice(1)
        : "";

      // Validate name matches (warning only)
      const providedName = cleanString(
        row["Name"] || row["name"] || row["Student Name"] || row["student_name"]
      );
      if (providedName && capitalizeName(providedName) !== student.name) {
        warnings.push({
          row: rowNumber,
          field: "Name",
          value: providedName,
          message: "Name mismatch",
          suggestion: `The name '${providedName}' doesn't match our records '${student.name}' for admission number ${admissionNumber}. The grade will still be imported.`,
        });
      }

      validData.push({
        student_id: student.id,
        assessment_id: assessmentId,
        score: score,
        remarks: capitalizedRemarks || null,
        studentName: student.name,
        admissionNumber: student.admissionNumber,
      });
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      data: validData,
    };
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const validTypes = [
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/csv",
    ];

    if (!validTypes.includes(selectedFile.type)) {
      toast({
        title: "Invalid file format",
        description: "Please upload an Excel file (.xlsx, .xls) or CSV file",
        variant: "destructive",
      });
      return;
    }

    setFile(selectedFile);
    setValidationResult(null);
    setProgress(0);
  };

  const processFile = async () => {
    if (!file) return;

    setIsProcessing(true);
    setProgress(10);

    try {
      setProgress(30);

      const result = await readExcelFile(file);
      const jsonData = result.data;

      // Check if we have data
      if (jsonData.length === 0) {
        toast({
          title: "Empty file",
          description:
            "The uploaded file contains no data. Please add grade data and try again.",
          variant: "destructive",
        });
        setIsProcessing(false);
        return;
      }

      setProgress(50);

      const validationResult = validateGrades(jsonData);
      setValidationResult(validationResult);
      setProgress(100);

      if (validationResult.valid && validationResult.data.length > 0) {
        toast({
          title: "Validation successful",
          description: `${
            validationResult.data.length
          } grades are ready to import${
            validationResult.warnings.length > 0
              ? ` (${validationResult.warnings.length} warnings)`
              : ""
          }`,
        });
      } else if (validationResult.errors.length > 0) {
        toast({
          title: "Validation errors found",
          description: `Please fix ${validationResult.errors.length} error${
            validationResult.errors.length > 1 ? "s" : ""
          } before importing`,
          variant: "destructive",
        });
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error processing file:", error);
      toast({
        title: "Error processing file",
        description:
          "There was an error reading your file. Please make sure it's a valid Excel or CSV file.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImport = () => {
    if (!validationResult || !validationResult.valid) return;

    onImportSuccess(validationResult.data);
    handleClose();

    toast({
      title: "Import successful",
      description: `${validationResult.data.length} grades imported successfully`,
    });
  };

  const handleClose = () => {
    setFile(null);
    setValidationResult(null);
    setProgress(0);
    setIsProcessing(false);
    onOpenChange(false);
  };

  const downloadTemplate = async () => {
    const template = [
      {
        "Admission Number": "Example: STU001",
        Name: "Example: John Doe",
        Score: "Example: 85",
        Remarks: "Example: Excellent work",
      },
      ...students.slice(0, 5).map((s) => ({
        "Admission Number": s.admissionNumber,
        Name: s.name,
        Score: "",
        Remarks: "",
      })),
    ];

    await exportToExcel(template, "grade_import_template", "Grades");
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TableChartIcon className="h-5 w-5" />
            Import Grades from Excel
          </DialogTitle>
          <DialogDescription>
            Upload an Excel or CSV file with student grades. Maximum{" "}
            {totalMarks} marks.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Download Template */}
          <Alert>
            <DownloadIcon className="h-4 w-4" />
            <AlertDescription>
              <div className="flex items-center justify-between">
                <span className="text-sm">
                  Need help? Download a template with your students pre-filled
                </span>
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  Download Template
                </Button>
              </div>
            </AlertDescription>
          </Alert>

          {/* File Upload */}
          <div className="space-y-2">
            <Label htmlFor="file-upload">Upload File</Label>
            <Input
              id="file-upload"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              disabled={isProcessing}
            />
            {file && (
              <p className="text-sm text-muted-foreground">
                Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>

          {/* Processing Progress */}
          {isProcessing && (
            <div className="space-y-2">
              <Progress value={progress} />
              <p className="text-sm text-center text-muted-foreground">
                Processing file... {progress}%
              </p>
            </div>
          )}

          {/* Validation Results */}
          {validationResult && (
            <div className="space-y-4">
              {/* Errors */}
              {validationResult.errors.length > 0 && (
                <Alert variant="destructive">
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-2">
                      <p className="font-semibold">
                        {validationResult.errors.length} Error
                        {validationResult.errors.length > 1 ? "s" : ""} Found
                      </p>
                      <div className="space-y-3 max-h-48 overflow-y-auto">
                        {validationResult.errors.map((error, idx) => (
                          <div
                            key={idx}
                            className="text-sm space-y-1 pb-2 border-b last:border-0"
                          >
                            <p className="font-medium">
                              Row {error.row}: {error.message}
                            </p>
                            <p className="text-xs opacity-90">
                              <span className="font-medium">Field:</span>{" "}
                              {error.field} |
                              <span className="font-medium"> Value:</span>{" "}
                              {String(error.value || "")}
                            </p>
                            <p className="text-xs bg-destructive/10 p-2 rounded">
                              💡 {error.suggestion}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {/* Warnings */}
              {validationResult.warnings.length > 0 && (
                <Alert>
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-2">
                      <p className="font-semibold">
                        {validationResult.warnings.length} Warning
                        {validationResult.warnings.length > 1 ? "s" : ""}
                      </p>
                      <div className="space-y-2 max-h-32 overflow-y-auto">
                        {validationResult.warnings.map((warning, idx) => (
                          <div key={idx} className="text-sm">
                            <p>
                              Row {warning.row}: {warning.message}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {warning.suggestion}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {/* Success Summary */}
              {validationResult.valid && validationResult.data.length > 0 && (
                <Alert>
                  <CheckCircleIcon className="h-4 w-4 text-success" />
                  <AlertDescription>
                    <p className="font-semibold text-success">
                      Ready to import {validationResult.data.length} grade
                      {validationResult.data.length > 1 ? "s" : ""}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      All grades have been validated and cleaned. Click "Import
                      Grades" to proceed.
                    </p>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          {!validationResult && file && (
            <Button onClick={processFile} disabled={isProcessing}>
              <UploadIcon className="mr-2 h-4 w-4" />
              {isProcessing ? "Processing..." : "Validate File"}
            </Button>
          )}
          {validationResult &&
            validationResult.valid &&
            validationResult.data.length > 0 && (
              <Button onClick={handleImport}>
                <CheckCircleIcon className="mr-2 h-4 w-4" />
                Import {validationResult.data.length} Grades
              </Button>
            )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
