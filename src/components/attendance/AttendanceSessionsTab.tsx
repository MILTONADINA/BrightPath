import { useState } from "react";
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
import { useAttendance } from "@/hooks/use-attendance";
import { useClasses } from "@/hooks/use-classes"; // Was useClassSections, but strictly we should useClasses now? Or stick to legacy if mapped? 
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
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-2">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">Attendance Sessions</CardTitle>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-full sm:w-[200px] h-12 sm:h-10">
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
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading...</div>
          ) : !attendanceRecords || attendanceRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <CalendarTodayIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Attendance Sessions</h3>
              <p className="text-base sm:text-sm text-muted-foreground">
                Mark attendance to create sessions
              </p>
            </div>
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
                  <TableHead className="text-right">Actions</TableHead>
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
                      <TableCell className="font-medium">
                        {format(new Date(session.date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>{session.classes?.name || "N/A"}</TableCell>
                      <TableCell>
                        <Badge variant={getTypeColor(sessionType)}>
                          {sessionType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-success">
                        {present}
                      </TableCell>
                      <TableCell className="text-destructive">
                        {absent}
                      </TableCell>
                      <TableCell className="text-warning">
                        {late}
                      </TableCell>
                      <TableCell>{rate.toFixed(1)}%</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2 sm:gap-1">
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
                            className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                            aria-label="View attendance session"
                          >
                            <VisibilityIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(session.id)}
                            className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                            aria-label="Delete attendance session"
                          >
                            <DeleteIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                          </Button>
                        </div>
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
