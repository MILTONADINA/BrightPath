import ErrorIcon from "@mui/icons-material/Error";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import type { ValidationError, ParsedCourseUnit } from "./courseUnitsTypes";

interface ValidationErrorsTableProps {
  validationErrors: ValidationError[];
}

export function ValidationErrorsTable({ validationErrors }: ValidationErrorsTableProps) {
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
                  <TableRow key={`${error.row}-${error.field}`}>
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

interface PreviewTableProps {
  parsedData: ParsedCourseUnit[];
}

export function PreviewTable({ parsedData }: PreviewTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>
          Preview ({parsedData.length} course units)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '300px' }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course Code</TableHead>
                <TableHead>Unit Code</TableHead>
                <TableHead>Unit Name</TableHead>
                <TableHead>Credits</TableHead>
                <TableHead>Order</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {parsedData.slice(0, 10).map((unit) => (
                <TableRow key={unit.row}>
                  <TableCell>{unit.course_code}</TableCell>
                  <TableCell>{unit.unit_code}</TableCell>
                  <TableCell>{unit.unit_name}</TableCell>
                  <TableCell>{unit.credits || "-"}</TableCell>
                  <TableCell>{unit.order_number ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {parsedData.length > 10 && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 1 }}>
              Showing first 10 of {parsedData.length} course units
            </Box>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
