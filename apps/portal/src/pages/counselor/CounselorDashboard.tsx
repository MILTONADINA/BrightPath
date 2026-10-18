import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import FavoriteIcon from "@mui/icons-material/Favorite";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import { Skeleton } from "@/components/ui/skeleton";
import { useCounselingSessions, useWelfareRecords } from "@/hooks/useCounseling";
import { counselorStats, recentSessions } from "./counselor-dashboard-stats";

export default function CounselorDashboard() {
  const navigate = useNavigate();

  // These four numbers were a literal `{ totalSessions: 0, ... }` — four zeros
  // presented as measurements, while the data sat behind two hooks this page
  // never called. A counselor with a full caseload read "0 sessions".
  const { data: sessions = [], isLoading: sessionsLoading, error: sessionsError, refetch: refetchSessions } = useCounselingSessions();
  const { data: welfare = [], isLoading: welfareLoading, error: welfareError, refetch: refetchWelfare } = useWelfareRecords();
  const isLoading = sessionsLoading || welfareLoading;
  const stats = counselorStats(sessions, welfare, new Date());
  const recent = recentSessions(sessions);

  // INV-TRUTH-001: failed session or welfare reads must not become four zero
  // measurements or a genuine "No recent sessions" message.
  const readError = sessionsError ?? welfareError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchSessions(), refetchWelfare()]); }} />;

  // A zero shown BEFORE the data lands is the same lie in slower clothing.
  const tile = (value: number) =>
    isLoading ? <Skeleton sx={{ height: 28, width: 48 }} /> : value;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Counselor Dashboard"
        description="Student counseling and welfare management"
      />

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sessions</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tile(stats.totalSessions)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This month</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Students</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tile(stats.activeStudents)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>In counseling</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming Sessions</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tile(stats.upcomingSessions)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This week</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Welfare Reports</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tile(stats.welfareReports)}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This term</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Quick Actions */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Button
              sx={{ width: '100%', justifyContent: 'flex-start' }}
              variant="outline"
              onClick={() => void navigate("/counselor/sessions")}
            >
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Schedule Session
            </Button>
            <Button
              sx={{ width: '100%', justifyContent: 'flex-start' }}
              variant="outline"
              onClick={() => void navigate("/counselor/welfare")}
            >
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Create Welfare Report
            </Button>
            <Button
              sx={{ width: '100%', justifyContent: 'flex-start' }}
              variant="outline"
              onClick={() => void navigate("/counselor/sessions?action=checkin")}
            >
              <FavoriteIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Student Check-in
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton sx={{ height: 64, width: '100%' }} />
            ) : recent.length === 0 ? (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                No recent sessions. Schedule a session to get started.
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }} data-testid="recent-sessions">
                {recent.map((session) => (
                  <Box key={session.id} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ textTransform: 'capitalize' }}>
                      {session.type} • {session.status}
                    </Box>
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                      {session.date?.slice(0, 10) ?? '—'}
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
