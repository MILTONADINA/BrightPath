import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import { useClassesImport } from "./hooks/useClassesImport";
import { ClassesValidationErrors } from "./ClassesValidationErrors";
import { ClassesPreviewTable } from "./ClassesPreviewTable";
import { ClassesImportProgress } from "./ClassesImportProgress";

interface ClassesImportProps {
  onComplete: () => void;
  correlationId: string;
}

export function ClassesImport({
  onComplete,
  correlationId,
}: ClassesImportProps) {
  const {
    isValidating,
    isImporting,
    parsedData,
    validationErrors,
    importResult,
    progress,
    fileInputRef,
    downloadTemplate,
    handleFileUpload,
    handleImport,
  } = useClassesImport(correlationId, onComplete);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Class Sections</CardTitle>
        <CardDescription>
          Upload CSV or Excel file with class sections/student groups (e.g.,
          "Form 1A", "Grade 10B")
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outline" onClick={() => downloadTemplate("csv")}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download CSV Template
          </Button>
          <Button variant="outline" onClick={() => downloadTemplate("xlsx")}>
            <TableChartIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Excel Template
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isValidating || isImporting}
          >
            <UploadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Upload File
          </Button>
          <Box component="input"
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            sx={{ display: 'none' }}
            onChange={handleFileUpload}
            aria-label="Upload classes file"
          />
        </Box>

        {isValidating && (
          <Alert>
            <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
            <AlertDescription>Validating file...</AlertDescription>
          </Alert>
        )}

        <ClassesPreviewTable
          parsedData={parsedData}
          importResult={importResult}
          hasValidationErrors={validationErrors.length > 0}
        />

        <ClassesValidationErrors validationErrors={validationErrors} />

        <ClassesImportProgress
          isImporting={isImporting}
          progress={progress}
          importResult={importResult}
          parsedDataLength={parsedData.length}
          hasValidationErrors={validationErrors.length > 0}
          onImport={handleImport}
        />
      </CardContent>
    </Card>
  );
}
