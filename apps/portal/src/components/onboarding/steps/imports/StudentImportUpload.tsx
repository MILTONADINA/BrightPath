import { RefObject } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

export interface StudentImportUploadProps {
  isValidating: boolean;
  isImporting: boolean;
  fileInputRef: RefObject<HTMLInputElement>;
  downloadTemplate: (format: "csv" | "xlsx") => Promise<void>;
  downloadReferenceData: () => Promise<void>;
  handleFileUpload: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
}

export function StudentImportUpload({
  isValidating,
  isImporting,
  fileInputRef,
  downloadTemplate,
  downloadReferenceData,
  handleFileUpload,
}: StudentImportUploadProps) {
  return (
    <>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="outline" onClick={() => downloadTemplate("csv")}>
          <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Download CSV Template
        </Button>
        <Button variant="outline" onClick={() => downloadTemplate("xlsx")}>
          <TableChartIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Download Excel Template
        </Button>
        <Button variant="outline" onClick={downloadReferenceData}>
          <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Download Available Classes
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
          aria-label="Upload students file"
        />
      </Box>

      {isValidating && (
        <Alert>
          <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
          <AlertDescription>Validating file...</AlertDescription>
        </Alert>
      )}
    </>
  );
}
