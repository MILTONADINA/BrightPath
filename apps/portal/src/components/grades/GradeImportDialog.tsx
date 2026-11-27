import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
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
import { readExcelFile, exportTemplateToExcel } from "@/lib/excel-utils";
import { toast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import { validateGrades, type ValidationResult, type ValidatedGradeRow } from "./gradeValidation";
import { ValidationResultsPanel } from "./ValidationResultsPanel";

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
  onImportSuccess: (grades: ValidatedGradeRow[]) => void;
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

      if (jsonData.length === 0) {
        toast({
          title: "Empty file",
          description: "The uploaded file contains no data. Please add grade data and try again.",
          variant: "destructive",
        });
        setIsProcessing(false);
        return;
      }

      setProgress(50);
      const vResult = validateGrades(jsonData, students, assessmentId, totalMarks);
      setValidationResult(vResult);
      setProgress(100);

      if (vResult.valid && vResult.data.length > 0) {
        toast({
          title: "Validation successful",
          description: `${vResult.data.length} grades are ready to import${vResult.warnings.length > 0 ? ` (${vResult.warnings.length} warnings)` : ""}`,
        });
      } else if (vResult.errors.length > 0) {
        toast({
          title: "Validation errors found",
          description: `Please fix ${vResult.errors.length} error${vResult.errors.length > 1 ? "s" : ""} before importing`,
          variant: "destructive",
        });
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error processing file:", error);
      toast({
        title: "Error processing file",
        description: "There was an error reading your file. Please make sure it's a valid Excel or CSV file.",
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
    try {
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
      await exportTemplateToExcel(template, "grade_import_template", "Grades");
    } catch (error) {
      toast({
        title: "Template download failed",
        description: error instanceof Error ? error.message : "Could not generate the template.",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ maxWidth: '3xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TableChartIcon sx={{ height: 20, width: 20 }} />
            Import Grades from Excel
          </DialogTitle>
          <DialogDescription>
            Upload an Excel or CSV file with student grades. Maximum {totalMarks} marks.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Alert>
            <DownloadIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ fontSize: '0.875rem' }}>
                  Need help? Download a template with your students pre-filled
                </Box>
                <Button variant="outline" size="sm" onClick={() => { void downloadTemplate(); /* downloadTemplate catches its own errors */ }}>
                  Download Template
                </Button>
              </Box>
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="file-upload">Upload File</Label>
            <Input
              id="file-upload"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => { void handleFileChange(e); /* handleFileChange has no awaited work; it toasts an invalid file type itself */ }}
              disabled={isProcessing}
            />
            {file && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </Box>
            )}
          </Box>

          {isProcessing && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Progress value={progress} />
              <Box component="p" sx={{ fontSize: '0.875rem', textAlign: 'center', color: 'text.secondary' }}>
                Processing file... {progress}%
              </Box>
            </Box>
          )}

          {validationResult && <ValidationResultsPanel validationResult={validationResult} />}
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          {!validationResult && file && (
            <Button onClick={() => { void processFile(); /* processFile catches its own errors */ }} disabled={isProcessing}>
              <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {isProcessing ? "Processing..." : "Validate File"}
            </Button>
          )}
          {validationResult && validationResult.valid && validationResult.data.length > 0 && (
            <Button onClick={handleImport}>
              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Import {validationResult.data.length} Grades
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
