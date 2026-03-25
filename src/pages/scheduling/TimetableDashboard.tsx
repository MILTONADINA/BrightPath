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
import Box from "@mui/material/Box";

interface TimetableEntry { id: string; day_of_week: string; period_number: number; start_time: string; end_time: string; room?: string; classes?: { name?: string }; subjects?: { name?: string; code?: string }; staff?: { profiles?: { full_name?: string } } }

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const dayColors: Record<string, string> = { monday: "bg-blue-100 text-blue-800", tuesday: "bg-green-100 text-green-800", wednesday: "bg-purple-100 text-purple-800", thursday: "bg-orange-100 text-orange-800", friday: "bg-pink-100 text-pink-800" };

export default function TimetableDashboard() {
  const { t } = useTranslation('pages');
  const { data: slots, isLoading, error: slotsError } = useTimetableSlots();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Timetable" description="View class schedules" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Slots</CardTitle>
            <ScheduleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSlots.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Classes</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{uniqueClasses.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subjects</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{uniqueSubjects.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Teachers</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{uniqueTeachers.length}</Box></CardContent>
        </Card>
      </Box>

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
                    <TableCell sx={{ fontWeight: 500 }}>{s.classes?.name || "-"}</TableCell>
                    <TableCell>{s.subjects?.name || "-"}</TableCell>
                    <TableCell>{s.staff?.profiles?.full_name || "-"}</TableCell>
                    <TableCell>{s.room || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No timetable entries</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
