import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import FavoriteIcon from "@mui/icons-material/Favorite";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";

export default function CounselorDashboard() {
  const navigate = useNavigate();

  const stats = {
    totalSessions: 0,
    activeStudents: 0,
    upcomingSessions: 0,
    welfareReports: 0,
  };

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
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalSessions}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This month</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Students</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.activeStudents}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>In counseling</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Upcoming Sessions</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.upcomingSessions}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This week</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Welfare Reports</CardTitle>
            <SecurityIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.welfareReports}</Box>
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
              onClick={() => navigate("/counselor/sessions")}
            >
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Schedule Session
            </Button>
            <Button
              sx={{ width: '100%', justifyContent: 'flex-start' }}
              variant="outline"
              onClick={() => navigate("/counselor/welfare")}
            >
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Create Welfare Report
            </Button>
            <Button
              sx={{ width: '100%', justifyContent: 'flex-start' }}
              variant="outline"
              onClick={() => navigate("/counselor/sessions?action=checkin")}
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
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              No recent sessions. Schedule a session to get started.
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}