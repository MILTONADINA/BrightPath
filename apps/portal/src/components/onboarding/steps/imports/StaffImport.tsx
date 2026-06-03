import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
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
import { Box } from "@mui/material";
import { useStaffImportLogic } from "./hooks/useStaffImportLogic";

export type {
  ValidationError,
  ParsedStaff,
  ImportResult,
} from "./hooks/useStaffImportLogic";

export function StaffImport({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const {
    isValidating,
    isImporting,
    parsedData,
    validationErrors,
    importResult,
    progress,
    fileInputRef,
    downloadTemplate,
    downloadDepartments,
    downloadRolesList,
    downloadAvailableClasses,
    handleFileUpload,
    handleImport,
  } = useStaffImportLogic({ onComplete, correlationId });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Staff</CardTitle>
        <CardDescription>
          Upload a CSV or Excel file with staff information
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
          <Button variant="outline" onClick={downloadDepartments}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Departments
          </Button>
          <Button variant="outline" onClick={downloadRolesList}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Roles List
          </Button>
          <Button variant="outline" onClick={downloadAvailableClasses}>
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
            aria-label="Upload staff file"
          />
        </Box>

        {isValidating && (
          <Alert>
            <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
            <AlertDescription>Validating file...</AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 && !importResult && (
          <Alert>
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Parsed {parsedData.length} rows from file
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Found {validationErrors.length} validation errors. Please fix them
              before importing.
            </AlertDescription>
          </Alert>
        )}

        {validationErrors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle sx={{ fontSize: '1rem' }}>Validation Errors</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea sx={{ height: '300px' }}>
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
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                          {error.field}
                        </TableCell>
                        <TableCell>{error.message}</TableCell>
                        <TableCell sx={{ color: 'text.secondary' }}>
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
                <CardTitle sx={{ fontSize: '1rem' }}>
                  Preview ({parsedData.length} staff members)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea sx={{ height: '300px' }}>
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
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 1 }}>
                      Showing first 10 of {parsedData.length} staff members
                    </Box>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          )}

        {isImporting && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Progress value={progress} />
            <Box component="p" sx={{ fontSize: '0.875rem', textAlign: 'center', color: 'text.secondary' }}>
              Importing... {Math.round(progress)}%
            </Box>
          </Box>
        )}

        {importResult && (
          <Alert
            variant={importResult.failed === 0 ? "success" : "destructive"}
          >
            {importResult.failed === 0 ? (
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            ) : (
              <CancelIcon sx={{ height: 16, width: 16 }} />
            )}
            <AlertDescription>
              Import complete: {importResult.successful} successful,{" "}
              {importResult.failed} failed
              {importResult.errors.length > 0 && (
                <Box sx={{ mt: 1, fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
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
                </Box>
              )}
            </AlertDescription>
          </Alert>
        )}

        {parsedData.length > 0 &&
          validationErrors.length === 0 &&
          !importResult && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button onClick={handleImport} disabled={isImporting}>
                {isImporting && (
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                )}
                Import {parsedData.length} Staff Members
              </Button>
            </Box>
          )}
      </CardContent>
    </Card>
  );
}
