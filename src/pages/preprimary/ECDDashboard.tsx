import React from 'react';
import AssignmentIcon from "@mui/icons-material/Assignment";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import FavoriteIcon from "@mui/icons-material/Favorite";
import PeopleIcon from "@mui/icons-material/People";
import StarIcon from "@mui/icons-material/Star";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useAuth } from '@/contexts/AuthContext';
import { useECDChildren, useDailyReportStats, useECDAttendanceToday, useECDSchedule } from '@/hooks/usePreprimary';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const ECDDashboard: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const today = format(new Date(), 'yyyy-MM-dd');

  // Use existing hooks for ECD data
  const { data: children, isLoading: childrenLoading, error: childrenError } = useECDChildren();
  
  // Fetch actual attendance from API
  const { data: attendanceStats, isLoading: attendanceLoading, error: attendanceError } = useECDAttendanceToday(today);
  
  const classStats = {
    totalChildren: attendanceStats?.total || children?.length || 0,
    presentToday: attendanceStats?.present || 0,
    data: children
  };

  // Fetch today's daily reports status
  const { data: fetchData } = useDailyReportStats(tenantId ?? undefined, today);
  
  const reportStats = {
      completed: fetchData?.completed || 0,
      pending: (classStats?.totalChildren || 0) - (fetchData?.completed || 0)
  };

  // Quick stats cards
  const statsCards = [
    { 
      title: 'Children Present', 
      value: `${classStats?.presentToday || 0}/${classStats?.totalChildren || 0}`,
      icon: PeopleIcon,
      color: 'text-blue-500',
      bgColor: 'bg-blue-50'
    },
    { 
      title: 'Daily Reports', 
      value: `${reportStats?.completed || 0} completed`,
      icon: AssignmentIcon,
      color: 'text-green-500',
      bgColor: 'bg-green-50',
      badge: reportStats?.pending ? `${reportStats.pending} pending` : undefined
    },
    { 
      title: 'Meals Logged', 
      value: 'Breakfast ✓',
      icon: Utensils,
      color: 'text-orange-500',
      bgColor: 'bg-orange-50'
    },
    { 
      title: 'Nap Time', 
      value: '1:00 - 2:30 PM',
      icon: DarkModeIcon,
      color: 'text-purple-500',
      bgColor: 'bg-purple-50'
    }
  ];

  // Fetch schedule from API
  const { data: scheduleData, isLoading: scheduleLoading, error: scheduleError } = useECDSchedule(today);

  const isLoading = childrenLoading || attendanceLoading || scheduleLoading;
  const error = childrenError || attendanceError || scheduleError;

  // Quick actions
  const quickActions = [
    { label: 'Mark Attendance', href: '/attendance/mark', icon: PeopleIcon },
    { label: 'Log Meals', href: '/preprimary/meals', icon: Utensils },
    { label: 'Record Milestones', href: '/preprimary/milestones', icon: StarIcon },
    { label: 'Daily Reports', href: '/preprimary/daily-reports', icon: AssignmentIcon },
    { label: 'Nap Tracking', href: '/preprimary/naps', icon: DarkModeIcon },
    { label: 'Message Parents', href: '/messaging', icon: ChatIcon }
  ];

  // Default schedule as fallback
  const defaultSchedule = [
    { time: '7:30 AM', activity: 'Arrival & Free Play', status: 'upcoming' as const },
    { time: '8:00 AM', activity: 'Circle Time - Songs & Stories', status: 'upcoming' as const },
    { time: '8:30 AM', activity: 'Breakfast', status: 'upcoming' as const },
    { time: '9:00 AM', activity: 'Learning Activity - Numbers', status: 'upcoming' as const },
    { time: '10:00 AM', activity: 'Outdoor Play', status: 'upcoming' as const },
    { time: '10:30 AM', activity: 'Morning Snack', status: 'upcoming' as const },
    { time: '11:00 AM', activity: 'Art & Craft Time', status: 'upcoming' as const },
    { time: '12:00 PM', activity: 'Lunch', status: 'upcoming' as const },
    { time: '1:00 PM', activity: 'Nap Time', status: 'upcoming' as const },
    { time: '2:30 PM', activity: 'Wake Up & Snack', status: 'upcoming' as const },
    { time: '3:00 PM', activity: 'Story Time & Goodbye', status: 'upcoming' as const }
  ];
  
  const dailySchedule = scheduleData?.length ? scheduleData : defaultSchedule;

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
        title="Failed to load ECD dashboard"
        message="Please try again or contact support."
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
          <div>
            <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <ChildCareIcon className="text-pink-500" sx={{ height: 32, width: 32 }} />
              ECD Dashboard
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Early Childhood Development • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </Box>
          </div>
          <Box sx={{ mt: { md: 0 } ,  mt: 2, display: 'flex', gap: 1 }}>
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
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {statsCards.map((stat) => (
            <Card key={stat.title}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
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
          <Card sx={{ gridColumn: { lg: 'span 2' } }}>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Today's Schedule
              </CardTitle>
              <CardDescription>Daily activities and learning time</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {dailySchedule.map((item) => (
                  <div 
                    key={item.time}
                    className={`flex items-center gap-4 p-3 rounded-lg border ${
                      item.status === 'completed' ? 'bg-green-50 border-green-200' :
                      item.status === 'in_progress' ? 'bg-blue-50 border-blue-200 ring-2 ring-blue-300' :
                      'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: 80 }}>{item.time}</Box>
                    <Box component="span" sx={{ flex: 1 }}>{item.activity}</Box>
                    <Badge variant={
                      item.status === 'completed' ? 'default' :
                      item.status === 'in_progress' ? 'secondary' : 'outline'
                    }>
                      {item.status === 'completed' ? '✓ Done' :
                       item.status === 'in_progress' ? 'Now' : 'Upcoming'}
                    </Badge>
                  </div>
                ))}
              </Box>
            </CardContent>
          </Card>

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
              <TabsContent value="cognitive" sx={{ mt: 2 }}>
                <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  <Box sx={{ p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>Problem Solving</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Sorting, matching, puzzles</Box>
                    <Box sx={{ mt: 1, height: '8px', bgcolor: 'blue.200', borderRadius: '9999px' }}>
                      <Box className="w-3/4" sx={{ height: '8px', bgcolor: 'blue.500', borderRadius: '9999px' }}></Box>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', mt: 0.5 }}>75% class progress</Box>
                  </Box>
                  <Box sx={{ p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>Number Recognition</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Counting 1-10</Box>
                    <Box sx={{ mt: 1, height: '8px', bgcolor: 'blue.200', borderRadius: '9999px' }}>
                      <Box className="w-1/2" sx={{ height: '8px', bgcolor: 'blue.500', borderRadius: '9999px' }}></Box>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', mt: 0.5 }}>50% class progress</Box>
                  </Box>
                  <Box sx={{ p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>Memory</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Recall and sequencing</Box>
                    <Box sx={{ mt: 1, height: '8px', bgcolor: 'blue.200', borderRadius: '9999px' }}>
                      <Box className="w-2/3" sx={{ height: '8px', bgcolor: 'blue.500', borderRadius: '9999px' }}></Box>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', mt: 0.5 }}>67% class progress</Box>
                  </Box>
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

        {/* Recent Activity Feed */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <FavoriteIcon className="text-pink-500" sx={{ height: 20, width: 20 }} />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {[
                { child: 'Amara K.', activity: 'Achieved "Counts to 5" milestone', time: '10 min ago', type: 'milestone' },
                { child: 'Kwame O.', activity: 'Had a great lunch today!', time: '30 min ago', type: 'meal' },
                { child: 'Fatima M.', activity: 'First successful potty use!', time: '1 hour ago', type: 'toilet' },
                { child: 'Blessing A.', activity: 'Daily report sent to parents', time: '2 hours ago', type: 'report' }
              ].map((activity) => (
                <Box key={`${activity.child}-${activity.time}`} sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                  <div className={`p-2 rounded-full ${
                    activity.type === 'milestone' ? 'bg-yellow-100' :
                    activity.type === 'meal' ? 'bg-orange-100' :
                    activity.type === 'toilet' ? 'bg-green-100' : 'bg-blue-100'
                  }`}>
                    {activity.type === 'milestone' ? <StarIcon sx={{ height: 16, width: 16, color: 'warning.main' }} /> :
                     activity.type === 'meal' ? <Utensils sx={{ height: 16, width: 16, color: 'warning.main' }} /> :
                     activity.type === 'toilet' ? <ChildCareIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> :
                     <AssignmentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />}
                  </div>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{activity.child}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{activity.activity}</Box>
                  </Box>
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{activity.time}</Box>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
    </Box>
  );
};

export default ECDDashboard;
