/**
 * Today's Schedule widget for Teacher Home
 */

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

export type TimetableSlotWithTime = { start_time: string; end_time: string; day_of_week?: number; id?: string; subjects?: { name?: string }; classes?: { name?: string }; room?: string; [key: string]: unknown };

interface TodayScheduleProps {
  todaySlots: TimetableSlotWithTime[];
  currentPeriod: TimetableSlotWithTime | undefined;
  nextPeriod: TimetableSlotWithTime | undefined;
}

export function TodaySchedule({ todaySlots, currentPeriod, nextPeriod }: TodayScheduleProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
          Today's Schedule
        </CardTitle>
      </CardHeader>
      <CardContent>
        {currentPeriod && (
          <Box sx={{ mb: 2, p: 2, borderRadius: '8px', borderColor: 'primary.main' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <AccessTimeIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
              <Box component="span" sx={{ fontWeight: 600, color: 'primary.main' }}>Now</Box>
            </Box>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
              {currentPeriod.subjects?.name || "Class"} - {currentPeriod.classes?.name}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Room {currentPeriod.room || "TBD"} • {currentPeriod.start_time} - {currentPeriod.end_time}
            </Box>
          </Box>
        )}

        {nextPeriod && !currentPeriod && (
          <Box sx={{ mb: 2, p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <AccessTimeIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
              <Box component="span" sx={{ fontWeight: 600 }}>Next</Box>
            </Box>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
              {nextPeriod.subjects?.name || "Class"} - {nextPeriod.classes?.name}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Room {nextPeriod.room || "TBD"} • {nextPeriod.start_time} - {nextPeriod.end_time}
            </Box>
          </Box>
        )}

        {todaySlots.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {todaySlots.map((slot: TimetableSlotWithTime, index: number) => (
              <Box
                key={index}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  p: 1.5,
                  border: 1,
                  borderColor: currentPeriod?.id === slot.id ? 'primary.main' : 'divider',
                  borderRadius: 2,
                  bgcolor: currentPeriod?.id === slot.id ? (t) => alpha(t.palette.primary.main, 0.05) : 'transparent',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'action.hover', px: 1, py: 0.5, borderRadius: 1 }}>
                    {slot.start_time} - {slot.end_time}
                  </Box>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{slot.subjects?.name || "Class"}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {slot.classes?.name} • Room {slot.room || "TBD"}
                    </Box>
                  </div>
                </Box>
                {currentPeriod?.id === slot.id && (
                  <Badge variant="default">Current</Badge>
                )}
              </Box>
            ))}
          </Box>
        ) : (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 2 }}>
            No classes scheduled for today
          </Box>
        )}

        <Button
          variant="outline"
          sx={{ width: '100%', mt: 2 }}
          onClick={() => { void navigate("/teacher/timetable"); }}
        >
          View Full Timetable <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
        </Button>
      </CardContent>
    </Card>
  );
}
