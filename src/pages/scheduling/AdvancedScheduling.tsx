import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { fetchAllTimetableEntries, type ScheduleCreatorEntry } from "@/lib/api/scheduling";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const dayNames = ["monday", "tuesday", "wednesday", "thursday", "friday"];
const timeSlots = [
  "08:00-09:00",
  "09:00-10:00",
  "10:00-11:00",
  "11:00-12:00",
  "12:00-13:00",
  "14:00-15:00",
  "15:00-16:00",
];

export default function AdvancedScheduling() {
  const { profile } = useAuth();

  const { data: schedules, isLoading } = useQuery({
    queryKey: ["timetable-entries-all"],
    queryFn: () => fetchAllTimetableEntries(),
  });

  const getScheduleForSlot = (dayIdx: number, timeSlot: string): ScheduleCreatorEntry[] => {
    if (!schedules) return [];

    const dayName = dayNames[dayIdx];
    const [slotStart, slotEnd] = timeSlot.split("-");

    return schedules.filter((entry: ScheduleCreatorEntry) => {
      if (!entry || !entry.day_of_week || !entry.start_time || !entry.end_time) {
        return false;
      }

      const entryDay = entry.day_of_week.toLowerCase();
      const startTime = typeof entry.start_time === 'string'
        ? entry.start_time.slice(0, 5)
        : '';
      const endTime = typeof entry.end_time === 'string'
        ? entry.end_time.slice(0, 5)
        : '';

      return entryDay === dayName && startTime === slotStart && endTime === slotEnd;
    });
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <CalendarTodayIcon className="h-8 w-8" />
          Advanced Scheduling
        </h1>
        <p className="text-muted-foreground">View and manage class schedules with conflict detection</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Weekly Timetable</CardTitle>
          <CardDescription>Interactive schedule grid with room allocations</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading schedule...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="border p-2 bg-muted">
                      <AccessTimeIcon className="h-4 w-4 mx-auto" />
                    </th>
                    {days.map((day) => (
                      <th key={day} className="border p-2 bg-muted font-medium">
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeSlots.map((slot) => (
                    <tr key={slot}>
                      <td className="border p-2 bg-muted text-sm font-medium">{slot}</td>
                      {days.map((day, dayIdx) => {
                        const daySchedules = getScheduleForSlot(dayIdx, slot);
                        return (
                          <td key={`${day}-${slot}`} className="border p-2 min-w-[150px]">
                            {daySchedules.map((schedule) => (
                              <div
                                key={schedule.id}
                                className="mb-2 p-2 rounded bg-primary/10 text-sm"
                              >
                                <div className="font-medium">
                                  {schedule.subjects?.code}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {schedule.classes?.name}
                                </div>
                                {schedule.room && (
                                  <Badge variant="secondary" className="mt-1 text-xs">
                                    {schedule.room}
                                  </Badge>
                                )}
                              </div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
