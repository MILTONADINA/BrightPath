/**
 * Half-day count card shared by the student and parent attendance pages. The
 * attendance rate denominator includes half_day, so the visible counts must
 * include it too or they no longer add up to the total behind the rate.
 */

import TimelapseIcon from "@mui/icons-material/Timelapse";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface AttendanceHalfDayStatCardProps {
  count: number;
  fontSize: string;
}

export function AttendanceHalfDayStatCard({ count, fontSize }: AttendanceHalfDayStatCardProps) {
  return (
    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Half day</CardTitle>
        <TimelapseIcon sx={{ height: 16, width: 16, color: 'warning.dark' }} />
      </CardHeader>
      <CardContent>
        <Box sx={{ fontSize, fontWeight: 700, color: 'warning.dark' }}>{count}</Box>
      </CardContent>
    </Card>
  );
}
