import Box from "@mui/material/Box";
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
import type { ParsedCourse } from "./hooks/useCourseParser";

interface CoursePreviewTableProps {
  parsedData: ParsedCourse[];
}

export function CoursePreviewTable({ parsedData }: CoursePreviewTableProps) {
  if (parsedData.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>
          Preview ({parsedData.length} courses)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '300px' }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Program</TableHead>
                <TableHead>Credits</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {parsedData.slice(0, 10).map((course) => (
                <TableRow key={course.row}>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                    {course.code}
                  </TableCell>
                  <TableCell>{course.name}</TableCell>
                  <TableCell>{course.program}</TableCell>
                  <TableCell>{course.credits || "-"}</TableCell>
                  <TableCell>{course.description || "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {parsedData.length > 10 && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 1 }}>
              Showing first 10 of {parsedData.length} courses
            </Box>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
