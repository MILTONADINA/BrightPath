import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TimetableSlot {
  id: string;
  day: number;
  startTime: string;
  endTime: string;
  course: string;
  teacher: string;
  room?: string;
}

interface TimetableGridProps {
  slots: TimetableSlot[];
  viewMode: "week" | "day";
}

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const timeSlots = [
  "08:00", "09:00", "10:00", "11:00", "12:00", 
  "13:00", "14:00", "15:00", "16:00"
];

export function TimetableGrid({ slots, viewMode: _viewMode }: TimetableGridProps) {
  const getSlotForTime = (day: number, time: string) => {
    return slots.find(
      (slot) => 
        slot.day === day && 
        slot.startTime <= time && 
        slot.endTime > time
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly Timetable</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="border p-2 bg-muted text-left font-semibold">Time</th>
                {days.map((day) => (
                  <th key={day} className="border p-2 bg-muted text-left font-semibold">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map((time) => (
                <tr key={time}>
                  <td className="border p-2 text-sm font-medium bg-muted/50">
                    {time}
                  </td>
                  {days.map((_, dayIndex) => {
                    const day = days[dayIndex];
                    const slot = getSlotForTime(dayIndex + 1, time);
                    return (
                      <td
                        key={day}
                        className="border p-2 hover:bg-muted/50 transition-colors"
                      >
                        {slot ? (
                          <div className="space-y-1">
                            <p className="font-semibold text-sm">{slot.course}</p>
                            <p className="text-xs text-muted-foreground">
                              {slot.teacher}
                            </p>
                            {slot.room && (
                              <Badge variant="outline" className="text-xs">
                                {slot.room}
                              </Badge>
                            )}
                            <p className="text-xs text-muted-foreground">
                              {slot.startTime} - {slot.endTime}
                            </p>
                          </div>
                        ) : (
                          <div className="text-center text-muted-foreground text-xs">
                            -
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
