import AccessTimeIcon from "@mui/icons-material/AccessTime";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ErrorIcon from "@mui/icons-material/Error";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { type ExamSlot } from "@/lib/api/teacher";
import { formatDbDate } from "@/lib/db-calendar-date";
import Box from "@mui/material/Box";

function calculateDuration(start: string, end: string): string {
  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);
  const startMins = startH * 60 + startM;
  const endMins = endH * 60 + endM;
  const diffMins = endMins - startMins;
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

interface ExamSlotsTableProps {
  examSlots: ExamSlot[] | undefined;
  isLoading: boolean;
  onEdit: (exam: ExamSlot) => void;
  onDelete: (examId: string) => void;
}

export function ExamSlotsTable({ examSlots, isLoading, onEdit, onDelete }: ExamSlotsTableProps) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Skeleton sx={{ height: 48, width: '100%' }} />
        <Skeleton sx={{ height: 48, width: '100%' }} />
        <Skeleton sx={{ height: 48, width: '100%' }} />
      </Box>
    );
  }

  if (!examSlots || examSlots.length === 0) {
    return (
      <Alert>
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          No exams scheduled yet. Click "Add Exam" to create your first exam slot.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Course</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Time</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead>Venue</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {examSlots.map((exam) => {
          const duration = calculateDuration(exam.start_time, exam.end_time);
          return (
            <TableRow key={exam.id}>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box sx={{ fontWeight: 500 }}>{exam.courses?.code}</Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{exam.courses?.name}</Box>
                </Box>
              </TableCell>
              {/* exam_date is @db.Date, not an instant. Formatting UTC midnight
                  in the viewer zone moves the timetable west of UTC; preserve
                  the authored calendar day (INV-TIME-001). */}
              <TableCell>{formatDbDate(exam.exam_date, "EEE, MMM d, yyyy")}</TableCell>
              <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                {exam.start_time} - {exam.end_time}
              </TableCell>
              <TableCell>
                <Badge variant="outline" sx={{ width: 'fit-content', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                  {duration}
                </Badge>
              </TableCell>
              <TableCell>{exam.venue || "—"}</TableCell>
              <TableCell sx={{ textAlign: 'right' }}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Edit"
                    onClick={() => onEdit(exam)}
                  >
                    <EditIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Delete"
                    onClick={() => {
                      if (confirm("Are you sure you want to delete this exam?")) {
                        onDelete(exam.id);
                      }
                    }}
                  >
                    <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                  </Button>
                </Box>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
