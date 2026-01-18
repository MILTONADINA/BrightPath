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
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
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
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <ChildCareIcon className="h-8 w-8 text-pink-500" />
              ECD Dashboard
            </h1>
            <p className="text-muted-foreground">
              Early Childhood Development • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
          <div className="mt-4 md:mt-0 flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/preprimary/daily-reports">
                <AssignmentIcon className="mr-2 h-4 w-4" />
                Create Daily Report
              </Link>
            </Button>
            <Button asChild>
              <Link to="/preprimary/milestones">
                <StarIcon className="mr-2 h-4 w-4" />
                Record Milestone
              </Link>
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {statsCards.map((stat) => (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                {stat.badge && (
                  <Badge variant="secondary" className="mt-1">{stat.badge}</Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Daily Schedule */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Today's Schedule
              </CardTitle>
              <CardDescription>Daily activities and learning time</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {dailySchedule.map((item) => (
                  <div 
                    key={item.time}
                    className={`flex items-center gap-4 p-3 rounded-lg border ${
                      item.status === 'completed' ? 'bg-green-50 border-green-200' :
                      item.status === 'in_progress' ? 'bg-blue-50 border-blue-200 ring-2 ring-blue-300' :
                      'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <span className="text-sm font-medium w-20">{item.time}</span>
                    <span className="flex-1">{item.activity}</span>
                    <Badge variant={
                      item.status === 'completed' ? 'default' :
                      item.status === 'in_progress' ? 'secondary' : 'outline'
                    }>
                      {item.status === 'completed' ? '✓ Done' :
                       item.status === 'in_progress' ? 'Now' : 'Upcoming'}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common tasks for ECD teachers</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {quickActions.map((action) => (
                  <Button 
                    key={action.href}  
                    variant="outline" 
                    className="h-auto py-4 flex flex-col gap-2"
                    asChild
                  >
                    <Link to={action.href}>
                      <action.icon className="h-5 w-5" />
                      <span className="text-xs">{action.label}</span>
                    </Link>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Developmental Focus Areas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUpIcon className="h-5 w-5" />
              Developmental Domains
            </CardTitle>
            <CardDescription>Track progress across key development areas</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="cognitive">
              <TabsList className="grid w-full grid-cols-3 lg:grid-cols-6">
                <TabsTrigger value="cognitive">Cognitive</TabsTrigger>
                <TabsTrigger value="language">Language</TabsTrigger>
                <TabsTrigger value="physical">Physical</TabsTrigger>
                <TabsTrigger value="social">Social</TabsTrigger>
                <TabsTrigger value="self-help">Self-Help</TabsTrigger>
                <TabsTrigger value="creative">Creative</TabsTrigger>
              </TabsList>
              <TabsContent value="cognitive" className="mt-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-medium">Problem Solving</h4>
                    <p className="text-sm text-muted-foreground">Sorting, matching, puzzles</p>
                    <div className="mt-2 h-2 bg-blue-200 rounded-full">
                      <div className="h-2 bg-blue-500 rounded-full w-3/4"></div>
                    </div>
                    <p className="text-xs mt-1">75% class progress</p>
                  </div>
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-medium">Number Recognition</h4>
                    <p className="text-sm text-muted-foreground">Counting 1-10</p>
                    <div className="mt-2 h-2 bg-blue-200 rounded-full">
                      <div className="h-2 bg-blue-500 rounded-full w-1/2"></div>
                    </div>
                    <p className="text-xs mt-1">50% class progress</p>
                  </div>
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-medium">Memory</h4>
                    <p className="text-sm text-muted-foreground">Recall and sequencing</p>
                    <div className="mt-2 h-2 bg-blue-200 rounded-full">
                      <div className="h-2 bg-blue-500 rounded-full w-2/3"></div>
                    </div>
                    <p className="text-xs mt-1">67% class progress</p>
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="language" className="mt-4">
                <p className="text-muted-foreground">Language development milestones and progress tracking.</p>
              </TabsContent>
              <TabsContent value="physical" className="mt-4">
                <p className="text-muted-foreground">Gross and fine motor skills development.</p>
              </TabsContent>
              <TabsContent value="social" className="mt-4">
                <p className="text-muted-foreground">Social-emotional development and interactions.</p>
              </TabsContent>
              <TabsContent value="self-help" className="mt-4">
                <p className="text-muted-foreground">Self-care skills like feeding, dressing, toilet training.</p>
              </TabsContent>
              <TabsContent value="creative" className="mt-4">
                <p className="text-muted-foreground">Art, music, and creative expression.</p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Recent Activity Feed */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FavoriteIcon className="h-5 w-5 text-pink-500" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                { child: 'Amara K.', activity: 'Achieved "Counts to 5" milestone', time: '10 min ago', type: 'milestone' },
                { child: 'Kwame O.', activity: 'Had a great lunch today!', time: '30 min ago', type: 'meal' },
                { child: 'Fatima M.', activity: 'First successful potty use!', time: '1 hour ago', type: 'toilet' },
                { child: 'Blessing A.', activity: 'Daily report sent to parents', time: '2 hours ago', type: 'report' }
              ].map((activity) => (
                <div key={`${activity.child}-${activity.time}`} className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
                  <div className={`p-2 rounded-full ${
                    activity.type === 'milestone' ? 'bg-yellow-100' :
                    activity.type === 'meal' ? 'bg-orange-100' :
                    activity.type === 'toilet' ? 'bg-green-100' : 'bg-blue-100'
                  }`}>
                    {activity.type === 'milestone' ? <StarIcon className="h-4 w-4 text-yellow-600" /> :
                     activity.type === 'meal' ? <Utensils className="h-4 w-4 text-orange-600" /> :
                     activity.type === 'toilet' ? <ChildCareIcon className="h-4 w-4 text-green-600" /> :
                     <AssignmentIcon className="h-4 w-4 text-blue-600" />}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{activity.child}</p>
                    <p className="text-sm text-muted-foreground">{activity.activity}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">{activity.time}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
    </div>
  );
};

export default ECDDashboard;
