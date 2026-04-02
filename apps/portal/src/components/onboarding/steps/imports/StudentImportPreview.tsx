import DescriptionIcon from "@mui/icons-material/Description";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import type { ParsedStudent } from "./hooks/useStudentImport";

export interface StudentImportPreviewProps {
  parsedData: ParsedStudent[];
  hasImportResult: boolean;
  hasValidationErrors: boolean;
}

export function StudentImportPreview({
  parsedData,
  hasImportResult,
  hasValidationErrors,
}: StudentImportPreviewProps) {
  if (parsedData.length === 0) return null;

  return (
    <>
      {!hasImportResult && (
        <Alert>
          <DescriptionIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Parsed {parsedData.length} rows from CSV file
          </AlertDescription>
        </Alert>
      )}

      {!hasValidationErrors && !hasImportResult && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1rem' }}>
              Preview ({parsedData.length} students)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea sx={{ height: '300px' }}>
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
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 1 }}>
                  Showing first 10 of {parsedData.length} students
                </Box>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </>
  );
}
