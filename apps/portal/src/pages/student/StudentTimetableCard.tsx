/**
 * Student Timetable Card + Stats Cards
 * Extracted from StudentHome.tsx
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { useNavigate } from "react-router-dom";
import { onActivate } from "@/lib/a11y/activate";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

type TimetableSlot = {
  id?: string;
  day_of_week?: string;
  start_time?: string;
  end_time?: string;
  subjects?: { name?: string } | null;
  room?: string | null;
  [key: string]: unknown;
};

interface TimetableCardProps {
  currentClass: string | undefined;
  currentPeriod: TimetableSlot | undefined;
  nextPeriod: TimetableSlot | undefined;
  todaySlots: TimetableSlot[];
}

export function TimetableCard({ currentClass, currentPeriod, nextPeriod, todaySlots }: TimetableCardProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ fontSize: 20 }} />
          Today's Timetable
        </CardTitle>
        <CardDescription>{currentClass || "Your classes for today"}</CardDescription>
      </CardHeader>
      <CardContent>
        {currentPeriod && (
          <Box sx={{ mb: 2, p: 2, borderRadius: '8px', borderColor: 'primary.main' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <AccessTimeIcon sx={{ fontSize: 20, color: 'primary.main' }} />
              <Box component="span" sx={{ fontWeight: 600, color: 'primary.main' }}>Now</Box>
            </Box>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
              {currentPeriod.subjects?.name || "Class"}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Room {currentPeriod.room || "TBD"} • {currentPeriod.start_time} - {currentPeriod.end_time}
            </Box>
          </Box>
        )}

        {nextPeriod && !currentPeriod && (
          <Box sx={{ mb: 2, p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <AccessTimeIcon sx={{ fontSize: 20, color: 'secondary.main' }} />
              <Box component="span" sx={{ fontWeight: 600 }}>Next</Box>
            </Box>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
              {nextPeriod.subjects?.name || "Class"}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Room {nextPeriod.room || "TBD"} • {nextPeriod.start_time} - {nextPeriod.end_time}
            </Box>
          </Box>
        )}

        {todaySlots.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {todaySlots.map((slot: TimetableSlot, index: number) => (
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
                  bgcolor: currentPeriod?.id === slot.id
                    ? (t) => alpha(t.palette.primary.main, 0.05)
                    : undefined,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'action.hover', px: 1, py: 0.5, borderRadius: 1 }}>
                    {slot.start_time} - {slot.end_time}
                  </Box>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{(slot.subjects as { name?: string } | null | undefined)?.name || "Class"}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Room {slot.room || "TBD"} • Teacher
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
          onClick={() => navigate("/student/timetable")}
        >
          View Full Timetable <ArrowForwardIcon sx={{ ml: 1, fontSize: 16 }} />
        </Button>
      </CardContent>
    </Card>
  );
}

interface StatsCardsProps {
  coursesCount: number;
  todaySlotsCount: number;
  recentGradesCount: number;
  outstandingFees: number;
}

export function StudentStatsCards({ coursesCount, todaySlotsCount, recentGradesCount, outstandingFees }: StatsCardsProps) {
  const navigate = useNavigate();

  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => navigate("/student/grades")} onKeyDown={onActivate(() => navigate("/student/grades"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>My Courses</CardTitle>
          <MenuBookIcon sx={{ fontSize: 20, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{coursesCount || 0}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Enrolled courses</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Classes</CardTitle>
          <CalendarTodayIcon sx={{ fontSize: 20, color: 'secondary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{todaySlotsCount}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Scheduled classes</Box>
        </CardContent>
      </Card>

      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => navigate("/student/grades")} onKeyDown={onActivate(() => navigate("/student/grades"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Recent Grades</CardTitle>
          <DescriptionIcon sx={{ fontSize: 20, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{recentGradesCount}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Released grades</Box>
        </CardContent>
      </Card>

      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => navigate("/student/fees")} onKeyDown={onActivate(() => navigate("/student/fees"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Outstanding Fees</CardTitle>
          <AttachMoneyIcon sx={{ fontSize: 20, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {outstandingFees && outstandingFees > 0
              ? `${outstandingFees.toLocaleString()}`
              : "None"}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            {outstandingFees && outstandingFees > 0 ? "Payment required" : "All clear"}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
