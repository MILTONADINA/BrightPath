/**
 * School Overview Dashboard
 * View school-wide statistics and metrics
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchoolStats } from "@/hooks/useSchoolStats";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function SchoolOverviewDashboard() {
  const { t } = useTranslation('pages');
  const { data: stats, isLoading, error: statsError } = useSchoolStats();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedStats = stats || { totalStudents: 0, totalStaff: 0, activeTerms: 0, pendingInvites: 0 };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="School Overview" description="View school-wide statistics and metrics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalStudents.toLocaleString()}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Enrolled students</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Staff</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.totalStaff.toLocaleString()}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Teachers & staff</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Terms</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.activeTerms}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Current term(s)</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Invites</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedStats.pendingInvites}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Awaiting response</Box>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Quick Metrics</CardTitle></CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'blue.600' }}>{Math.round(typedStats.totalStudents / Math.max(typedStats.totalStaff, 1))}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Student:Staff Ratio</Box>
            </Box>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'green.50', borderRadius: '8px' }}>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600' }}>{typedStats.totalStudents + typedStats.totalStaff}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Users</Box>
            </Box>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'purple.50', borderRadius: '8px' }}>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'purple.600' }}>Active</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>School Status</Box>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
