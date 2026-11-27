/**
 * Student Grades, Attendance, Assignments, and Announcements Cards
 * Extracted from StudentHome.tsx
 */

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { formatDbDate } from "@/lib/db-calendar-date";
import Box from "@mui/material/Box";

interface GradeEntry {
  id: string;
  marks_obtained?: number | string | null;
  max_marks?: number | string | null;
  percentage?: number | string | null;
  letter_grade?: string | null;
  subjects?: { name?: string } | null;
  assessments?: { name?: string; date?: string | null } | null;
}

interface GradesCardProps {
  recentGrades: GradeEntry[] | undefined;
}

export function GradesCard({ recentGrades }: GradesCardProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>My Grades</CardTitle>
            <CardDescription>Latest released grades</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => { void navigate("/student/grades"); /* void: router navigation does not reject unhandled */ }}>
            View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </Box>
      </CardHeader>
      <CardContent>
        {recentGrades && recentGrades.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {recentGrades.slice(0, 5).map((grade) => {
              // Prefer the precomputed `percentage`; fall back to marks_obtained/max_marks.
              const percentage = grade.percentage != null && grade.percentage !== ""
                ? Math.round(Number(grade.percentage))
                : grade.max_marks && grade.marks_obtained != null
                  ? Math.round((Number(grade.marks_obtained) / Number(grade.max_marks)) * 100)
                  : 0;
              return (
                <Box key={grade.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{grade.subjects?.name || "Subject"}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {grade.assessments?.name || "Assessment"} • {grade.assessments?.date ? formatDbDate(grade.assessments.date, "MMM d, yyyy") : "N/A"}
                    </Box>
                  </div>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box component="p" sx={{ fontWeight: 700, fontSize: '1.125rem' }}>{percentage}%</Box>
                    <Badge variant="outline">{grade.letter_grade || "N/A"}</Badge>
                  </Box>
                </Box>
              );
            })}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No grades available yet</p>
            <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Grades will be published when results are released</Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

interface AttendanceCardProps {
  attendanceSummary: { present: number; absent: number; late: number; rate: number };
}

export function AttendanceCard({ attendanceSummary }: AttendanceCardProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Summary</CardTitle>
        <CardDescription>This term attendance overview</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Attendance Rate</Box>
            <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>{attendanceSummary?.rate || 0}%</Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'success.main' }}>{attendanceSummary?.present || 0}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Present</Box>
            </Box>
            <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'error.main' }}>{attendanceSummary?.absent || 0}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Absent</Box>
            </Box>
            <Box sx={{ textAlign: 'center', p: 1.5, borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'warning.main' }}>{attendanceSummary?.late || 0}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Late</Box>
            </Box>
          </Box>
          <Button
            variant="outline"
            sx={{ width: '100%' }}
            onClick={() => { void navigate("/student/attendance"); /* void: router navigation does not reject unhandled */ }}
          >
            View Full Attendance History <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

interface AssignmentsAnnouncementsProps {
  assignments: { pending: number; submitted: number };
  announcements: Array<{ id: string; subject?: string | null; created_at?: string | unknown }> | undefined;
}

export function AssignmentsAnnouncementsCards({ assignments, announcements }: AssignmentsAnnouncementsProps) {
  const navigate = useNavigate();

  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader>
          <CardTitle>Assignments</CardTitle>
        </CardHeader>
        <CardContent>
          {assignments && (assignments.pending > 0 || assignments.submitted > 0) ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box component="span" sx={{ fontSize: '0.875rem' }}>Pending</Box>
                <Badge variant="destructive">{assignments.pending}</Badge>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box component="span" sx={{ fontSize: '0.875rem' }}>Submitted</Box>
                <Badge variant="default">{assignments.submitted}</Badge>
              </Box>
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No assignments at this time</p>
            </Box>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <NotificationsIcon sx={{ height: 20, width: 20 }} />
            Announcements
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {announcements && announcements.length > 0 ? (
            announcements.slice(0, 3).map((announcement) => (
              <Box key={announcement.id} sx={{ fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Box component="p" sx={{ fontWeight: 500 }}>{announcement.subject || "Announcement"}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  {announcement.created_at ? format(new Date(announcement.created_at as string), "MMM d, yyyy") : "N/A"}
                </Box>
              </Box>
            ))
          ) : (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent announcements</Box>
          )}
          <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => { void navigate("/student/announcements"); /* void: router navigation does not reject unhandled */ }}>
            View All <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
