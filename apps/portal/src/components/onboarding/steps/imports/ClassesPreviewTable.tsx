import DescriptionIcon from "@mui/icons-material/Description";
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
import type { ParsedClass, ImportResult } from "./hooks/useClassesImport";

interface ClassesPreviewTableProps {
  parsedData: ParsedClass[];
  importResult: ImportResult | null;
  hasValidationErrors: boolean;
}

export function ClassesPreviewTable({
  parsedData,
  importResult,
  hasValidationErrors,
}: ClassesPreviewTableProps) {
  if (parsedData.length === 0) {
    return null;
  }

  return (
    <>
      {!importResult && (
        <Alert>
          <DescriptionIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Parsed {parsedData.length} rows from file
          </AlertDescription>
        </Alert>
      )}

      {!hasValidationErrors && !importResult && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1rem' }}>
              Preview ({parsedData.length} classes)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea sx={{ height: '300px' }}>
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
                      <TableCell>
                        {classData.academic_year || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {parsedData.length > 10 && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 1 }}>
                  Showing first 10 of {parsedData.length} classes
                </Box>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </>
  );
}
