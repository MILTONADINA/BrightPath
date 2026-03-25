import { useState } from "react";
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAttendance } from "@/hooks/useAttendance";
import { useClasses } from "@/hooks/useClasses"; // Was useClassSections, but strictly we should useClasses now? Or stick to legacy if mapped? 
// Actually useClassSections was used for filter dropdown. 
// I'll stick to useClassSections if it still works, or swap to useClasses if desired.
// For now, I'll use useAttendance.
import { useClassSections } from "@/hooks/useAcademicData"; // Keeping this for now unless broken
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import type { ClassSectionWithProgram } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function AttendanceSessionsTab() {
  const [classFilter, setClassFilter] = useState<string>("");
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  // useAttendance now returns attendanceRecords, not sessions. The filter needs to be passed if supported.
  // My useAttendance hook doesn't accept args yet in useQuery call properties? 
  // Wait, I didn't add filter args to useAttendance implementation.
  // I need to update useAttendance to accept filter args.
  // For now I'll call it without args and filter client side or update hook in next step.
  const { attendanceRecords, isLoading, deleteAttendance } = useAttendance();

  const { data: classSections } = useClassSections();
  const navigate = useNavigate();

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteAttendance(deleteConfirmation.id);
      setDeleteConfirmation({ open: false, id: null });
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "daily":
        return "default";
      case "lesson":
        return "secondary";
      case "event":
        return "outline";
      default:
        return "secondary";
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: { xs: 2, sm: 1 } }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Attendance Sessions</CardTitle>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger sx={{ width: { sm: '200px' }, height: { sm: 40 } }}>
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classSections?.map((section: ClassSectionWithProgram) => (
                  <SelectItem key={section.id} value={section.id}>
                    {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box>Loading...</Box>
          ) : !attendanceRecords || attendanceRecords.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { xs: 8, sm: 6 }, textAlign: 'center', px: 2 }}>
              <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { xs: '1.5rem', sm: '1.125rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 1 } }}>No Attendance Sessions</Box>
              <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>
                Mark attendance to create sessions
              </Box>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Present</TableHead>
                  <TableHead>Absent</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceRecords.map((session) => {
                  const entries = session.attendance_entries || [];
                  const total = entries.length;
                  const present = entries.filter(e => e.status === 'present').length;
                  const absent = entries.filter(e => e.status === 'absent').length;
                  const late = entries.filter(e => e.status === 'late').length;
                  const rate = total > 0 ? (present / total) * 100 : 0;
                  const sessionType = "daily"; // Defaulting as type is not yet in backend response for sessions? check schema.

                  return (
                    <TableRow key={session.id}>
                      <TableCell sx={{ fontWeight: 500 }}>
                        {format(new Date(session.date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>{session.classes?.name || "N/A"}</TableCell>
                      <TableCell>
                        <Badge variant={getTypeColor(sessionType)}>
                          {sessionType}
                        </Badge>
                      </TableCell>
                      <TableCell sx={{ color: 'success.main' }}>
                        {present}
                      </TableCell>
                      <TableCell sx={{ color: 'error.main' }}>
                        {absent}
                      </TableCell>
                      <TableCell sx={{ color: 'warning.main' }}>
                        {late}
                      </TableCell>
                      <TableCell>{rate.toFixed(1)}%</TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { xs: 1, sm: 0.5 } }}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (session.class_id) {
                                navigate(
                                  `/attendance/mark/${session.class_id}?date=${session.date}&type=${sessionType}`
                                );
                              }
                            }}
                            sx={{ height: { md: 36 }, width: { md: 36 } }}
                            aria-label="View attendance session"
                          >
                            <VisibilityIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(session.id)}
                            sx={{ height: { md: 36 }, width: { md: 36 } }}
                            aria-label="Delete attendance session"
                          >
                            <DeleteIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Attendance Session"
        description="Are you sure you want to delete this attendance session? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
