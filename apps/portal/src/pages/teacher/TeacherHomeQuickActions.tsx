/**
 * Quick Actions and Stats Cards for Teacher Home
 */

import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { useNavigate } from "react-router-dom";
import { onActivate } from "@/lib/a11y/activate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

interface QuickActionsAndStatsProps {
  classCount: number;
  studentCount: number;
  attendanceToMark: number;
  ungradedCount: number | null;
  assessmentStatsError?: Error | null;
  assessmentStatsLoading?: boolean;
  retryAssessmentStats?: () => void;
  pendingAssessmentCount: number;
  todaySlotsCount: number;
}

export function QuickActionsAndStats({
  classCount,
  studentCount,
  attendanceToMark,
  ungradedCount,
  assessmentStatsError,
  assessmentStatsLoading,
  retryAssessmentStats,
  pendingAssessmentCount,
  todaySlotsCount,
}: QuickActionsAndStatsProps) {
  const navigate = useNavigate();

  return (
    <>
      {/* Quick Actions */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        <Button
          variant="outline"
          sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
          onClick={() => { void navigate("/teacher/attendance"); }}
        >
          <AssignmentTurnedInIcon sx={{ height: 24, width: 24 }} />
          <span>Mark Attendance</span>
        </Button>
        <Button
          variant="outline"
          sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
          onClick={() => { void navigate("/teacher/grade-entry"); }}
        >
          <DescriptionIcon sx={{ height: 24, width: 24 }} />
          <span>Enter Grades</span>
        </Button>
        <Button
          variant="outline"
          sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
          onClick={() => { void navigate("/teacher/my-classes"); }}
        >
          <PeopleIcon sx={{ height: 24, width: 24 }} />
          <span>View My Classes</span>
        </Button>
        <Button
          variant="outline"
          sx={{ height: 96, display: 'flex', flexDirection: 'column', gap: 1 }}
          onClick={() => { void navigate("/communication?action=compose"); }}
        >
          <ChatIcon sx={{ height: 24, width: 24 }} />
          <span>Send Message</span>
        </Button>
      </Box>

      {/* Stats Cards */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>My Classes</CardTitle>
            <MenuBookIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{classCount}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {studentCount} total students
            </Box>
          </CardContent>
        </Card>

        <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => { void navigate("/teacher/attendance"); }} onKeyDown={onActivate(() => { void navigate("/teacher/attendance"); })}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Attendance to Mark</CardTitle>
            <AssignmentTurnedInIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceToMark}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Sessions today</Box>
          </CardContent>
        </Card>

        <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => { void navigate("/teacher/grade-entry"); }} onKeyDown={onActivate(() => { void navigate("/teacher/grade-entry"); })}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Ungraded Assessments</CardTitle>
            <DescriptionIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {assessmentStatsLoading ? 'Loading…' : assessmentStatsError ? 'Unavailable' : ungradedCount}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {assessmentStatsError ? (
                <Button size="sm" onClick={(event) => { event.stopPropagation(); retryAssessmentStats?.(); }}>
                  Retry
                </Button>
              ) : `${pendingAssessmentCount} pending`}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Lessons</CardTitle>
            <CalendarTodayIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{todaySlotsCount}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Classes scheduled</Box>
          </CardContent>
        </Card>
      </Box>
    </>
  );
}
