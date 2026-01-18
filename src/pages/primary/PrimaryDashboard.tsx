import React, { useState } from 'react';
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

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
const PrimaryDashboard: React.FC = () => {
  const { user, tenantId } = useAuth();

  // Use existing hook instead of inline queries
  const { data: schoolStats } = useSchoolStats();

  // Quick stats cards
  const statsCards = [
    { 
      title: 'Total Students', 
      value: schoolStats?.totalStudents || 0,
      icon: PeopleIcon,
      color: 'text-blue-500',
      bgColor: 'bg-blue-50',
      change: '+12 this term'
    },
    { 
      title: 'Teaching Staff', 
      value: schoolStats?.totalStaff || 0,
      icon: SchoolIcon,
      color: 'text-green-500',
      bgColor: 'bg-green-50'
    },
    { 
      title: 'Classes', 
      value: schoolStats?.totalClasses || 0,
      icon: MenuBookIcon,
      color: 'text-purple-500',
      bgColor: 'bg-purple-50'
    },
    { 
      title: 'Attendance Rate', 
      value: `${schoolStats?.attendanceRate || 0}%`,
      icon: AssignmentTurnedInIcon,
      color: 'text-orange-500',
      bgColor: 'bg-orange-50'
    }
  ];

  // Quick actions
  const quickActions = [
    { label: 'Mark Attendance', href: '/attendance/mark', icon: AssignmentTurnedInIcon },
    { label: 'Homework Tracker', href: '/primary/homework', icon: DescriptionIcon },
    { label: 'Reading Program', href: '/primary/reading', icon: MenuBookIcon },
    { label: 'Prefect System', href: '/primary/prefects', icon: EmojiEventsIcon },
    { label: 'KCPE Prep', href: '/primary/kcpe', icon: SchoolIcon },
    { label: 'CAT Management', href: '/primary/cats', icon: BarChartIcon }
  ];

  // Grade level overview
  const gradeLevels = [
    { grade: 'Grade 1', students: 45, classes: 2, avgAttendance: 96 },
    { grade: 'Grade 2', students: 42, classes: 2, avgAttendance: 94 },
    { grade: 'Grade 3', students: 48, classes: 2, avgAttendance: 95 },
    { grade: 'Grade 4', students: 44, classes: 2, avgAttendance: 93 },
    { grade: 'Grade 5', students: 40, classes: 2, avgAttendance: 92 },
    { grade: 'Grade 6', students: 38, classes: 2, avgAttendance: 94 }
  ];

  // Recent announcements (simulated)
  const announcements = [
    { title: 'CAT 2 Schedule Released', date: '2 hours ago', type: 'academic' },
    { title: 'Sports Day Preparation', date: 'Yesterday', type: 'event' },
    { title: 'KCPE Mock Exam Next Week', date: '2 days ago', type: 'exam' }
  ];

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <SchoolIcon className="h-8 w-8 text-primary" />
              Primary School Dashboard
            </h1>
            <p className="text-muted-foreground">
              Headteacher Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
          <div className="mt-4 md:mt-0 flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/admin/announcements">
                <NotificationsIcon className="mr-2 h-4 w-4" />
                New Announcement
              </Link>
            </Button>
            <Button asChild>
              <Link to="/reports">
                <BarChartIcon className="mr-2 h-4 w-4" />
                View Reports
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
                {stat.change && (
                  <p className="text-xs text-muted-foreground">{stat.change}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Grade Level Overview */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                Grade Level Overview
              </CardTitle>
              <CardDescription>Student distribution and attendance by grade</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {gradeLevels.map((level) => (
                  <div key={level.grade} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-20 font-medium">{level.grade}</div>
                      <div className="text-sm text-muted-foreground">
                        {level.students} students • {level.classes} classes
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm">Attendance:</span>
                      <Badge variant={level.avgAttendance >= 95 ? 'default' : 'secondary'}>
                        {level.avgAttendance}%
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common primary school tasks</CardDescription>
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
                      <span className="text-xs text-center">{action.label}</span>
                    </Link>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Lower Section */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Announcements */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <NotificationsIcon className="h-5 w-5" />
                Recent Announcements
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {announcements.map((item) => (
                  <div key={item.title} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium">{item.title}</p>
                      <p className="text-sm text-muted-foreground">{item.date}</p>
                    </div>
                    <Badge variant="outline">{item.type}</Badge>
                  </div>
                ))}
              </div>
              <Button variant="link" className="mt-4 w-full" asChild>
                <Link to="/admin/announcements">View All Announcements</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Upcoming Events */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Upcoming Events
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { event: 'KCPE Mock Exams', date: 'Mon, Jan 6', type: 'exam' },
                  { event: 'Parent-Teacher Meeting', date: 'Thu, Jan 9', type: 'meeting' },
                  { event: 'Sports Day', date: 'Sat, Jan 11', type: 'event' },
                  { event: 'Term 1 Midterm Break', date: 'Jan 13-17', type: 'holiday' }
                ].map((event) => (
                  <div key={event.event} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium">{event.event}</p>
                      <p className="text-sm text-muted-foreground">{event.date}</p>
                    </div>
                    <Badge variant={
                      event.type === 'exam' ? 'destructive' :
                      event.type === 'holiday' ? 'secondary' : 'outline'
                    }>
                      {event.type}
                    </Badge>
                  </div>
                ))}
              </div>
              <Button variant="link" className="mt-4 w-full" asChild>
                <Link to="/calendar">View Full Calendar</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
};

export default PrimaryDashboard;
