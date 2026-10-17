/**
 * ECD Daily Schedule
 * Shows today's schedule/activities for ECD dashboard
 */

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Box from "@mui/material/Box";

interface ScheduleItem {
  time: string;
  activity: string;
  status: 'completed' | 'in_progress' | 'upcoming';
}

interface ECDDailyScheduleProps {
  schedule: ScheduleItem[];
}

export function ECDDailySchedule({ schedule }: ECDDailyScheduleProps) {
  return (
    <Card sx={{ gridColumn: { lg: 'span 2' } }}>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
          Today's Schedule
        </CardTitle>
        <CardDescription>Daily activities and learning time</CardDescription>
      </CardHeader>
      <CardContent>
        {schedule.length === 0 ? (
          /* The dashboard used to hand this card an eleven-row literal
             timetable whenever the fetch came back empty — which is always,
             since there is no schedule model yet. Saying nothing is configured
             is the truth; inventing a day is not. */
          <Box sx={{ color: 'text.secondary' }} data-testid="schedule-empty">
            No schedule configured for today.
          </Box>
        ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {schedule.map((item) => (
            <div
              key={item.time}
              className={`flex items-center gap-4 p-3 rounded-lg border ${
                item.status === 'completed' ? 'bg-green-50 border-green-200' :
                item.status === 'in_progress' ? 'bg-blue-50 border-blue-200 ring-2 ring-blue-300' :
                'bg-gray-50 border-gray-200'
              }`}
            >
              <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: 80 }}>{item.time}</Box>
              <Box component="span" sx={{ flex: 1 }}>{item.activity}</Box>
              <Badge variant={
                item.status === 'completed' ? 'default' :
                item.status === 'in_progress' ? 'secondary' : 'outline'
              }>
                {item.status === 'completed' ? 'Done' :
                 item.status === 'in_progress' ? 'Now' : 'Upcoming'}
              </Badge>
            </div>
          ))}
        </Box>
        )}
      </CardContent>
    </Card>
  );
}
