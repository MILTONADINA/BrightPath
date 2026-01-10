/**
 * Timetable Dashboard
 * View and manage class timetables
 */

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { ErrorState } from "@/components/shared/ErrorState";
import ScheduleIcon from "@mui/icons-material/Schedule";
import ClassIcon from "@mui/icons-material/Class";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTimetableSlots } from "@/hooks/useTimetable";
import { useTranslation } from "react-i18next";

interface TimetableEntry { id: string; day_of_week: string; period_number: number; start_time: string; end_time: string; room?: string; classes?: { name?: string }; subjects?: { name?: string; code?: string }; staff?: { profiles?: { full_name?: string } } }

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const dayColors: Record<string, string> = { monday: "bg-blue-100 text-blue-800", tuesday: "bg-green-100 text-green-800", wednesday: "bg-purple-100 text-purple-800", thursday: "bg-orange-100 text-orange-800", friday: "bg-pink-100 text-pink-800" };

export default function TimetableDashboard() {
  const { t } = useTranslation('pages');
  const { data: slots, isLoading, error: slotsError } = useTimetableSlots();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedSlots = (slots || []) as TimetableEntry[];
  const uniqueClasses = [...new Set(typedSlots.map(s => s.classes?.name).filter(Boolean))];
  const uniqueSubjects = [...new Set(typedSlots.map(s => s.subjects?.name).filter(Boolean))];
  const uniqueTeachers = [...new Set(typedSlots.map(s => s.staff?.profiles?.full_name).filter(Boolean))];

  return (
    <div className="space-y-6">
      <PageHeader title="Timetable" description="View class schedules" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Slots</CardTitle>
            <ScheduleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedSlots.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Classes</CardTitle>
            <ClassIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{uniqueClasses.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Subjects</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{uniqueSubjects.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Teachers</CardTitle>
            <PersonIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{uniqueTeachers.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Schedule</CardTitle><CardDescription>{typedSlots.length} entries</CardDescription></CardHeader>
        <CardContent>
          {typedSlots.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Day</TableHead><TableHead>Period</TableHead><TableHead>Time</TableHead><TableHead>Class</TableHead><TableHead>Subject</TableHead><TableHead>Teacher</TableHead><TableHead>Room</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedSlots.slice(0, 20).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell><Badge className={dayColors[s.day_of_week?.toLowerCase()] || ""}>{s.day_of_week}</Badge></TableCell>
                    <TableCell>{s.period_number}</TableCell>
                    <TableCell>{s.start_time} - {s.end_time}</TableCell>
                    <TableCell className="font-medium">{s.classes?.name || "-"}</TableCell>
                    <TableCell>{s.subjects?.name || "-"}</TableCell>
                    <TableCell>{s.staff?.profiles?.full_name || "-"}</TableCell>
                    <TableCell>{s.room || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><CalendarTodayIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No timetable entries</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
