import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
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
  const { data: schedules, isLoading } = useQuery({
    queryKey: ["schedule-slots"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_slots")
        .select(`
          *,
          class_sections(name),
          courses(name, code)
        `);
      if (error) throw error;
      return data;
    },
  });

  const getScheduleForSlot = (day: number, timeSlot: string) => {
    return schedules?.filter((s: unknown) => {
      const dayOfWeek = s.day_of_week;
      const startTime = s.start_time.slice(0, 5);
      const endTime = s.end_time.slice(0, 5);
      const slotTime = `${startTime}-${endTime}`;
      return dayOfWeek === day && slotTime === timeSlot;
    });
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Calendar className="h-8 w-8" />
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
                      <Clock className="h-4 w-4 mx-auto" />
                    </th>
                    {days.map((day, idx) => (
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
                        const daySchedules = getScheduleForSlot(dayIdx + 1, slot);
                        return (
                          <td key={`${day}-${slot}`} className="border p-2 min-w-[150px]">
                            {daySchedules?.map((schedule: unknown) => (
                              <div
                                key={schedule.id}
                                className="mb-2 p-2 rounded bg-primary/10 text-sm"
                              >
                                <div className="font-medium">
                                  {schedule.courses?.code}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {schedule.class_sections?.name}
                                </div>
                                {schedule.room_id && (
                                  <Badge variant="secondary" className="mt-1 text-xs">
                                    Room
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
