import React from 'react';
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WorkIcon from "@mui/icons-material/Work";
import { useAuth } from '@/contexts/AuthContext';
import { useSchoolStats } from '@/hooks/useSchoolStats';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import Box from "@mui/material/Box";
import { SecondaryUniversityTab } from './SecondaryUniversityTab';

const SecondaryPrincipalDashboard: React.FC = () => {
  useAuth();

  // Use existing hook instead of inline queries
  const { data: schoolStats, isLoading, error } = useSchoolStats();

  // Loading state
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load dashboard"
        message="Please try again or contact support."
      />
    );
  }

  // Stats cards
  const statsCards = [
    {
      title: 'Total Students',
      value: schoolStats?.totalStudents || 0,
      icon: PeopleIcon,
      color: '#3b82f6',
      bgColor: '#eff6ff'
    },
    {
      title: 'Teaching Staff',
      value: schoolStats?.totalStaff || 0,
      icon: SchoolIcon,
      color: '#22c55e',
      bgColor: '#f0fdf4'
    }
  ];

  // Quick actions
  const quickActions = [
    { label: 'Subject Combinations', href: '/secondary/combinations', icon: MenuBookIcon },
    { label: 'Form Streaming', href: '/secondary/streaming', icon: BarChartIcon },
    { label: 'University Apps', href: '/secondary/university', icon: BusinessIcon },
    { label: 'KCSE Analytics', href: '/secondary/kcse', icon: TrendingUpIcon },
    { label: 'Career Counseling', href: '/secondary/careers', icon: WorkIcon },
    { label: 'Prefect Board', href: '/secondary/prefects', icon: EmojiEventsIcon }
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            Secondary School Dashboard
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Principal Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </Box>
        </div>
        <Box sx={{ mt: { xs: 2, md: 0 }, display: 'flex', gap: 1 }}>
          <Button variant="outline" asChild>
            <Link to="/secondary/kcse">
              <GpsFixedIcon sx={{ mr: 1, height: 16, width: 16 }} />
              KCSE Prep
            </Link>
          </Button>
          <Button asChild>
            <Link to="/secondary/university">
              <BusinessIcon sx={{ mr: 1, height: 16, width: 16 }} />
              University Apps
            </Link>
          </Button>
        </Box>
      </Box>

      {/* Stats Cards */}
      <Box data-testid="secondary-backed-stats" sx={{ gridTemplateColumns: { lg: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statsCards.map((stat) => (
          <Card key={stat.title}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: stat.bgColor }}>
                <stat.icon sx={{ fontSize: 16, color: stat.color }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Tabs defaultValue="academic">
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <TabsTrigger value="academic">Academic Overview</TabsTrigger>
          <TabsTrigger value="university">University Admissions</TabsTrigger>
          <TabsTrigger value="actions">Quick Actions</TabsTrigger>
        </TabsList>

        <TabsContent value="academic" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card data-testid="academic-analytics-unavailable">
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MenuBookIcon sx={{ height: 20, width: 20 }} />
                Academic analytics unavailable
              </CardTitle>
              <CardDescription>
                Subject-combination and form-performance data are not available from the school analytics service.
              </CardDescription>
            </CardHeader>
          </Card>
        </TabsContent>

        <TabsContent value="university" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <SecondaryUniversityTab universityStats={[]} />
        </TabsContent>

        <TabsContent value="actions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common secondary school management tasks</CardDescription>
            </CardHeader>
            <CardContent>
              <Box data-testid="secondary-quick-actions" sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, 1fr)' }, gap: 2 }}>
                {quickActions.map((action) => (
                  <Button 
                    key={action.href} 
                    variant="outline" 
                    sx={{ height: 'auto', py: 3, display: 'flex', flexDirection: 'column', gap: 1 }}
                    asChild
                  >
                    <Link to={action.href}>
                      <action.icon sx={{ height: 24, width: 24 }} />
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>{action.label}</Box>
                    </Link>
                  </Button>
                ))}
              </Box>
            </CardContent>
          </Card>

          <Card data-testid="calendar-unavailable">
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                School calendar unavailable
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ color: 'text.secondary' }}>
                Upcoming tenant events are not available on this dashboard.
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default SecondaryPrincipalDashboard;
