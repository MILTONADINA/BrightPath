import React from 'react';
import AssignmentIcon from "@mui/icons-material/Assignment";
import ChatIcon from "@mui/icons-material/Chat";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import PeopleIcon from "@mui/icons-material/People";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import StarIcon from "@mui/icons-material/Star";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useAuth } from '@/contexts/AuthContext';
import { useECDChildren, useDailyReportStats, useECDAttendanceToday, useECDSchedule } from '@/hooks/usePreprimary';
import { useTodaysReports } from '@/hooks/useDailyReports';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import { formatDbDate } from '@/lib/db-calendar-date';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { ECDDailySchedule } from './ECDDailySchedule';
import { ECDRecentActivity } from './ECDRecentActivity';

import Box from "@mui/material/Box";

// Tailwind is not in this build — map the stored Tailwind tokens to MUI palette values.
const iconTextColor: Record<string, string> = {
  'text-blue-500': 'info.main',
  'text-green-500': 'success.main',
  'text-orange-500': 'warning.main',
  'text-purple-500': 'secondary.main',
};
const iconBgColor: Record<string, string> = {
  'bg-blue-50': 'info.light',
  'bg-green-50': 'success.light',
  'bg-orange-50': 'warning.light',
  'bg-purple-50': 'secondary.light',
};

const ECDDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const tenantId = profile?.tenant_id;
  // INV-TIME-001: attendance/report/schedule routes share a tenant calendar
  // day. A browser-local default could make the three cards query the wrong day.
  const today = configLoading ? '' : tenantToday(locale.timezone);

  const { data: children, isLoading: childrenLoading, error: childrenError, refetch: refetchChildren } = useECDChildren();
  const { data: attendanceStats, isLoading: attendanceLoading, error: attendanceError, refetch: refetchAttendance } = useECDAttendanceToday(today);
  const classStats = {
    totalChildren: attendanceStats?.total || children?.length || 0,
    presentToday: attendanceStats?.present || 0,
    data: children
  };

  const { data: fetchData, error: reportStatsError, refetch: refetchReportStats } = useDailyReportStats(tenantId ?? undefined, today);
  const reportStats = {
      completed: fetchData?.completed || 0,
      pending: (classStats?.totalChildren || 0) - (fetchData?.completed || 0)
  };

  const statsCards = [
    { title: 'Children Present', value: `${classStats?.presentToday || 0}/${classStats?.totalChildren || 0}`, icon: PeopleIcon, color: 'text-blue-500', bgColor: 'bg-blue-50' },
    { title: 'Daily Reports', value: `${reportStats?.completed || 0} completed`, icon: AssignmentIcon, color: 'text-green-500', bgColor: 'bg-green-50', badge: reportStats?.pending ? `${reportStats.pending} pending` : undefined },
  ];

  const { data: scheduleData, isLoading: scheduleLoading, error: scheduleError, refetch: refetchSchedule } = useECDSchedule(today);

  // Deliberately NOT folded into the page-level isLoading/error below: the
  // activity card owns its own three states, so a failed reports read shows as
  // a failed read there rather than blanking the whole dashboard.
  const {
    data: recentReports,
    isLoading: reportsLoading,
    error: reportsError,
  } = useTodaysReports(today);

  const isLoading = configLoading || childrenLoading || attendanceLoading || scheduleLoading;
  const error = childrenError || attendanceError || reportStatsError || scheduleError;

  const quickActions = [
    { label: 'Mark Attendance', href: '/attendance/mark', icon: PeopleIcon },
    { label: 'Log Meals', href: '/preprimary/meals', icon: RestaurantIcon },
    { label: 'Record Milestones', href: '/preprimary/milestones', icon: StarIcon },
    { label: 'Daily Reports', href: '/preprimary/daily-reports', icon: AssignmentIcon },
    { label: 'Nap Tracking', href: '/preprimary/naps', icon: DarkModeIcon },
    { label: 'Message Parents', href: '/messaging', icon: ChatIcon }
  ];

  // `fetchECDSchedule` returns [] unconditionally — there is no schedule model
  // behind /preprimary/schedule yet — so the eleven-row "defaultSchedule" that
  // used to sit here rendered on 100% of loads: an invented timetable badged
  // "Upcoming", presented as this nursery's actual day. An empty card that says
  // so is the honest answer until a real source exists.
  const dailySchedule = scheduleData ?? [];

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (error) {
    // INV-TRUTH-001: a failed dashboard read is unavailable, never a real zero KPI.
    return (
      <ErrorState
        error={error}
        title="Failed to load ECD dashboard"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchChildren(), refetchAttendance(), refetchReportStats(), refetchSchedule()]); }}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <ChildCareIcon sx={{ height: 32, width: 32, color: 'secondary.main' }} />
              ECD Dashboard
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Early Childhood Development • {formatDbDate(today, 'EEEE, MMMM d, yyyy', '')}
            </Box>
          </div>
          <Box sx={{ mt: { xs: 2, md: 0 }, display: 'flex', gap: 1 }}>
            <Button variant="outline" asChild>
              <Link to="/preprimary/daily-reports">
                <AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Daily Report
              </Link>
            </Button>
            <Button asChild>
              <Link to="/preprimary/milestones">
                <StarIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Record Milestone
              </Link>
            </Button>
          </Box>
        </Box>

        {/* Stats Cards */}
        <Box data-testid="ecd-operational-stats" sx={{ gridTemplateColumns: { lg: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {statsCards.map((stat) => (
            <Card key={stat.title}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
                <Box sx={{ p: 1, borderRadius: '8px', bgcolor: iconBgColor[stat.bgColor] }}>
                  <stat.icon sx={{ height: 16, width: 16, color: iconTextColor[stat.color] }} />
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
                {stat.badge && (
                  <Badge variant="secondary" sx={{ mt: 0.5 }}>{stat.badge}</Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Main Content */}
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Daily Schedule */}
          <ECDDailySchedule schedule={dailySchedule} />

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common tasks for ECD teachers</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
                {quickActions.map((action) => (
                  <Button 
                    key={action.href}  
                    variant="outline" 
                    sx={{ height: 'auto', py: 2, display: 'flex', flexDirection: 'column', gap: 1 }}
                    asChild
                  >
                    <Link to={action.href}>
                      <action.icon sx={{ height: 20, width: 20 }} />
                      <Box component="span" sx={{ fontSize: '0.75rem' }}>{action.label}</Box>
                    </Link>
                  </Button>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Developmental Focus Areas */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TrendingUpIcon sx={{ height: 20, width: 20 }} />
              Developmental Domains
            </CardTitle>
            <CardDescription>Track progress across key development areas</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="cognitive">
              <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: { lg: 'repeat(6, 1fr)' } }}>
                <TabsTrigger value="cognitive">Cognitive</TabsTrigger>
                <TabsTrigger value="language">Language</TabsTrigger>
                <TabsTrigger value="physical">Physical</TabsTrigger>
                <TabsTrigger value="social">Social</TabsTrigger>
                <TabsTrigger value="self-help">Self-Help</TabsTrigger>
                <TabsTrigger value="creative">Creative</TabsTrigger>
              </TabsList>
              {/* These three cards used to draw 75% / 50% / 67% progress bars
                  from width literals, with matching "N% class progress"
                  captions, under the heading "Track progress across key
                  development areas" — no query on this page feeds them. A
                  teacher read them as this class's real standing. The five
                  sibling tabs already say what this surface honestly knows;
                  this one now matches them, and points at the milestone
                  register that holds the real records. */}
              <TabsContent value="cognitive" sx={{ mt: 2 }}>
                <Box component="p" sx={{ color: 'text.secondary' }} data-testid="cognitive-domain-note">
                  Problem solving, number recognition and memory milestones are
                  recorded per child. Open Record Milestones to view or add them.
                </Box>
              </TabsContent>
              <TabsContent value="language" sx={{ mt: 2 }}>
                <Box component="p" sx={{ color: 'text.secondary' }}>Language development milestones and progress tracking.</Box>
              </TabsContent>
              <TabsContent value="physical" sx={{ mt: 2 }}>
                <Box component="p" sx={{ color: 'text.secondary' }}>Gross and fine motor skills development.</Box>
              </TabsContent>
              <TabsContent value="social" sx={{ mt: 2 }}>
                <Box component="p" sx={{ color: 'text.secondary' }}>Social-emotional development and interactions.</Box>
              </TabsContent>
              <TabsContent value="self-help" sx={{ mt: 2 }}>
                <Box component="p" sx={{ color: 'text.secondary' }}>Self-care skills like feeding, dressing, toilet training.</Box>
              </TabsContent>
              <TabsContent value="creative" sx={{ mt: 2 }}>
                <Box component="p" sx={{ color: 'text.secondary' }}>Art, music, and creative expression.</Box>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Recent Activity Feed — driven by this tenant's daily reports.
            It used to map a four-name literal (Amara K./Kwame O./Fatima M./
            Blessing A.) that rendered identically to real records on every
            load, including for a nursery with no children enrolled. Its own
            read now owns its loading/empty/error states, so a failed fetch
            here neither blanks the dashboard nor reads as "nothing happened". */}
        <ECDRecentActivity
          reports={recentReports}
          roster={children}
          isLoading={reportsLoading}
          error={reportsError}
        />
    </Box>
  );
};

export default ECDDashboard;
