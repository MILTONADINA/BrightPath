import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { fetchAllTimetableEntries, type ScheduleCreatorEntry } from "@/lib/api/scheduling";
import { deriveScheduleAxes, scheduleWallTime } from "./schedule-grid-axes";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { ErrorState } from '@/components/shared/ErrorState';
import { TableCell } from "@mui/material";

export default function AdvancedScheduling() {
  useAuth();

  const { data: schedules, isLoading, error, refetch } = useQuery({
    queryKey: ["timetable-entries-all"],
    queryFn: () => fetchAllTimetableEntries(),
  });

  const axes = deriveScheduleAxes(schedules ?? []);
  const getScheduleForSlot = (dayName: string, timeSlot: string): ScheduleCreatorEntry[] => {
    if (!schedules) return [];

    const [slotStart, slotEnd] = timeSlot.split("-");

    return schedules.filter((entry: ScheduleCreatorEntry) => {
      if (!entry || !entry.day_of_week || !entry.start_time || !entry.end_time) {
        return false;
      }

      const entryDay = entry.day_of_week.toLowerCase();
      // start_time/end_time are @db.Time values Prisma serializes as full ISO
      // datetimes (e.g. "1970-01-01T08:00:00.000Z"); extract the wall-clock
      // HH:mm so the comparison against slotStart/slotEnd succeeds. Mirrors
      // ClassTimetable's fmtTime().
      const startTime = scheduleWallTime(entry.start_time);
      const endTime = scheduleWallTime(entry.end_time);

      return entryDay === dayName && startTime === slotStart && endTime === slotEnd;
    });
  };

  // INV-TRUTH-001: a failed schedule read is unavailable, not a genuinely empty grid.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); }} />;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ height: 32, width: 32 }} />
          Advanced Scheduling
        </Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>View and manage class schedules with conflict detection</Box>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Weekly Timetable</CardTitle>
          <CardDescription>Interactive schedule grid with room allocations</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading schedule...</Box>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                <thead>
                  <tr>
                    <TableCell component="th" sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100' }}>
                      <AccessTimeIcon sx={{ height: 16, width: 16, mx: 'auto' }} />
                    </TableCell>
                    {axes.days.map((day) => (
                      <TableCell component="th" key={day.value} sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', fontWeight: 500 }}>
                        {day.label}
                      </TableCell>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {axes.slots.map((slot) => (
                    <tr key={slot}>
                      <TableCell sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', fontSize: '0.875rem', fontWeight: 500 }}>{slot}</TableCell>
                      {axes.days.map((day) => {
                        const daySchedules = getScheduleForSlot(day.value, slot);
                        return (
                          <TableCell key={`${day.value}-${slot}`} sx={{ border: 1, borderColor: 'divider', p: 1, minWidth: '150px' }}>
                            {daySchedules.map((schedule) => (
                              <Box
                                key={schedule.id} sx={{ mb: 1, p: 1, borderRadius: 1, fontSize: '0.875rem', bgcolor: (t) => alpha(t.palette.primary.main, 0.1) }}>
                                <Box sx={{ fontWeight: 500 }}>
                                  {schedule.subjects?.code}
                                </Box>
                                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                  {schedule.class_sections?.name ?? schedule.classes?.name}
                                </Box>
                                {schedule.room && (
                                  <Badge variant="secondary" sx={{ mt: 0.5, fontSize: '0.75rem' }}>
                                    {schedule.room}
                                  </Badge>
                                )}
                              </Box>
                            ))}
                          </TableCell>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
