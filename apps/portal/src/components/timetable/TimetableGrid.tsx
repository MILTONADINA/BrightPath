import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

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
        <Box sx={{ overflowX: 'auto' }}>
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Box component="th" sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', textAlign: 'left', fontWeight: 600 }}>Time</Box>
                {days.map((day) => (
                  <Box component="th" key={day} sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', textAlign: 'left', fontWeight: 600 }}>
                    {day}
                  </Box>
                ))}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map((time) => (
                <tr key={time}>
                  <Box component="td" sx={{ border: 1, borderColor: 'divider', p: 1, fontSize: '0.875rem', fontWeight: 500, bgcolor: 'action.hover' }}>
                    {time}
                  </Box>
                  {days.map((_, dayIndex) => {
                    const day = days[dayIndex];
                    const slot = getSlotForTime(dayIndex + 1, time);
                    return (
                      <Box
                        component="td"
                        key={day}
                        sx={{ border: 1, borderColor: 'divider', p: 1, transition: 'background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
                      >
                        {slot ? (
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                            <Box component="p" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>{slot.course}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              {slot.teacher}
                            </Box>
                            {slot.room && (
                              <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                                {slot.room}
                              </Badge>
                            )}
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              {slot.startTime} - {slot.endTime}
                            </Box>
                          </Box>
                        ) : (
                          <Box sx={{ textAlign: 'center', color: 'text.secondary', fontSize: '0.75rem' }}>
                            -
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
