import React from 'react';
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useAuth } from '@/contexts/AuthContext';
import { useSchoolStats } from '@/hooks/useSchoolStats';
import { useGradeLevelOverview } from '@/hooks/useGradeLevelOverview';
import { useAnnouncements } from '@/hooks/useAnnouncements';
import { useCalendarEvents } from '@/hooks/useCalendarEvents';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { isPastDueDay, tenantToday } from "@/lib/date/tenant-day";
const PrimaryDashboard: React.FC = () => {
  useAuth();
  const { locale } = useTenantConfig();

  // Use existing hook instead of inline queries
  const { data: schoolStats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useSchoolStats();
  const { data: gradeLevels = [], isLoading: gradeLevelsLoading, error: gradeLevelsError, refetch: refetchGradeLevels } = useGradeLevelOverview();
  const { announcements, isLoading: announcementsLoading, error: announcementsError, refetch: refetchAnnouncements } = useAnnouncements();

  // R121-35 / INV-TIME-001: event dates are calendar days. Resolve the tenant's
  // day once; a UTC/device instant could query and retain yesterday's school day.
  const today = tenantToday(locale.timezone);
  const { data: calendarEvents = [], isLoading: eventsLoading, error: eventsError, refetch: refetchEvents } = useCalendarEvents(today);
  const upcomingEvents = [...calendarEvents]
    .filter((event) => !isPastDueDay(event.start_date, today))
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, 5);
  const recentAnnouncements = [...announcements]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  if (statsLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', minHeight: 400 }}><LoadingSpinner /></Box>;
  }
  if (statsError || !schoolStats) {
    return <ErrorState error={statsError || new Error('School statistics unavailable')}
      title="Failed to load school statistics" retry={() => void refetchStats()} />;
  }
  // INV-TRUTH-001: failed grade, announcement, or calendar reads are not genuine empty panels.
  const supportingError = gradeLevelsError || announcementsError || eventsError;
  if (supportingError) return <ErrorState error={supportingError} title="Failed to load dashboard details"
    retry={() => void Promise.all([refetchGradeLevels(), refetchAnnouncements(), refetchEvents()])} />;

  // Quick stats cards
  const statsCards: { title: string; value: number | string; icon: typeof PeopleIcon; color: string; bgColor: string; change?: string }[] = [
    {
      title: 'Total Students',
      value: schoolStats.totalStudents,
      icon: PeopleIcon,
      color: '#3b82f6',
      bgColor: '#eff6ff'
    },
    {
      title: 'Teaching Staff',
      value: schoolStats.totalStaff,
      icon: SchoolIcon,
      color: '#22c55e',
      bgColor: '#f0fdf4'
    },
    {
      title: 'Classes',
      value: schoolStats.totalClasses,
      icon: MenuBookIcon,
      color: '#a855f7',
      bgColor: '#faf5ff'
    },
    {
      title: 'Attendance Rate',
      value: `${schoolStats.attendanceRate}%`,
      icon: AssignmentTurnedInIcon,
      color: '#f97316',
      bgColor: '#fff7ed'
    }
  ];

  // Quick actions
  const quickActions = [
    { label: 'Mark Attendance', href: '/attendance/tracker', icon: AssignmentTurnedInIcon },
    { label: 'Homework Tracker', href: '/primary/homework', icon: DescriptionIcon },
    { label: 'Reading Program', href: '/primary/reading', icon: MenuBookIcon },
    { label: 'Prefect System', href: '/primary/prefects', icon: EmojiEventsIcon },
    { label: 'KCPE Prep', href: '/primary/kcpe', icon: SchoolIcon },
    { label: 'CAT Management', href: '/primary/cats', icon: BarChartIcon }
  ];

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em', display: 'flex', alignItems: 'center', gap: 1 }}>
              <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
              Primary School Dashboard
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Headteacher Overview • {formatDbDate(today, 'EEEE, MMMM d, yyyy')}
            </Box>
          </div>
          <Box sx={{ mt: { xs: 2, md: 0 }, display: 'flex', gap: 1 }}>
            <Button variant="outline" asChild>
              <Link to="/admin/announcements">
                <NotificationsIcon sx={{ mr: 1, height: 16, width: 16 }} />
                New Announcement
              </Link>
            </Button>
            <Button asChild>
              <Link to="/reports">
                <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
                View Reports
              </Link>
            </Button>
          </Box>
        </Box>

        {/* Stats Cards */}
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {statsCards.map((stat) => (
            <Card key={stat.title}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
                <Box sx={{ p: 1, borderRadius: '8px', bgcolor: stat.bgColor }}>
                  <stat.icon sx={{ height: 16, width: 16, color: stat.color }} />
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
                {stat.change && (
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{stat.change}</Box>
                )}
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Main Content */}
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Grade Level Overview */}
          <Card sx={{ gridColumn: { lg: 'span 2' } }}>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                Grade Level Overview
              </CardTitle>
              <CardDescription>Student distribution and attendance by grade</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {gradeLevels.map((level) => (
                  <Box key={level.gradeLevelId} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ width: '80px', fontWeight: 500 }}>{level.name}</Box>
                      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {level.students} students • {level.classes} classes
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Attendance:</Box>
                      <Badge variant={level.avgAttendance !== null && level.avgAttendance >= 95 ? 'default' : 'secondary'}>
                        {level.avgAttendance === null ? 'Not available' : `${level.avgAttendance}%`}
                      </Badge>
                    </Box>
                  </Box>
                ))}
                {!gradeLevelsLoading && gradeLevels.length === 0 && (
                  <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary', fontSize: '0.875rem' }}>
                    No grade levels configured yet.
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common primary school tasks</CardDescription>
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
                      <Box component="span" sx={{ fontSize: '0.75rem', textAlign: 'center' }}>{action.label}</Box>
                    </Link>
                  </Button>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Lower Section */}
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Recent Announcements */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <NotificationsIcon sx={{ height: 20, width: 20 }} />
                Recent Announcements
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {recentAnnouncements.map((item) => (
                  <Box key={item.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <Box sx={{ flex: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{item.title}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {item.created_at ? formatDistanceToNow(new Date(item.created_at), { addSuffix: true }) : ''}
                      </Box>
                    </Box>
                    {item.priority && <Badge variant="outline">{item.priority}</Badge>}
                  </Box>
                ))}
                {!announcementsLoading && recentAnnouncements.length === 0 && (
                  <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary', fontSize: '0.875rem' }}>
                    No announcements yet.
                  </Box>
                )}
              </Box>
              <Button variant="link" sx={{ mt: 2, width: '100%' }} asChild>
                <Link to="/admin/announcements">View All Announcements</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Upcoming Events */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Upcoming Events
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {upcomingEvents.map((event) => (
                  <Box key={event.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{event.title}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {formatDbDate(event.start_date, 'EEE, MMM d')}
                      </Box>
                    </div>
                    <Badge variant={
                      event.event_type === 'exam' ? 'destructive' :
                      event.event_type === 'holiday' ? 'secondary' : 'outline'
                    }>
                      {event.event_type}
                    </Badge>
                  </Box>
                ))}
                {!eventsLoading && upcomingEvents.length === 0 && (
                  <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary', fontSize: '0.875rem' }}>
                    No upcoming events.
                  </Box>
                )}
              </Box>
              <Button variant="link" sx={{ mt: 2, width: '100%' }} asChild>
                <Link to="/calendar">View Full Calendar</Link>
              </Button>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </>
  );
};

export default PrimaryDashboard;
