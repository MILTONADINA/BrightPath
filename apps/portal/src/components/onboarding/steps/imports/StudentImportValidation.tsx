import ErrorIcon from "@mui/icons-material/Error";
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
import type { ValidationError } from "./hooks/useStudentImport";

export interface StudentImportValidationProps {
  validationErrors: ValidationError[];
}

export function StudentImportValidation({
  validationErrors,
}: StudentImportValidationProps) {
  if (validationErrors.length === 0) return null;

  return (
    <>
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          Found {validationErrors.length} validation errors. Please fix them
          before importing.
        </AlertDescription>
      </Alert>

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
                    key={`error-${error.row}-${error.field}-${error.message.slice(0, 20)}`}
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
    </>
  );
}
