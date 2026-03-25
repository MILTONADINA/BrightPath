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
import Box from "@mui/material/Box";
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
          <div>
            <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
              Primary School Dashboard
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Headteacher Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </Box>
          </div>
          <Box sx={{ mt: { md: 0 } ,  mt: 2, display: 'flex', gap: 1 }}>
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
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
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
                  <Box key={level.grade} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ width: '80px', fontWeight: 500 }}>{level.grade}</Box>
                      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {level.students} students • {level.classes} classes
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Attendance:</Box>
                      <Badge variant={level.avgAttendance >= 95 ? 'default' : 'secondary'}>
                        {level.avgAttendance}%
                      </Badge>
                    </Box>
                  </Box>
                ))}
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
                {announcements.map((item) => (
                  <Box key={item.title} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <Box sx={{ flex: 1 }}>
                      <Box component="p" sx={{ fontWeight: 500 }}>{item.title}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.date}</Box>
                    </Box>
                    <Badge variant="outline">{item.type}</Badge>
                  </Box>
                ))}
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
                {[
                  { event: 'KCPE Mock Exams', date: 'Mon, Jan 6', type: 'exam' },
                  { event: 'Parent-Teacher Meeting', date: 'Thu, Jan 9', type: 'meeting' },
                  { event: 'Sports Day', date: 'Sat, Jan 11', type: 'event' },
                  { event: 'Term 1 Midterm Break', date: 'Jan 13-17', type: 'holiday' }
                ].map((event) => (
                  <Box key={event.event} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{event.event}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{event.date}</Box>
                    </div>
                    <Badge variant={
                      event.type === 'exam' ? 'destructive' :
                      event.type === 'holiday' ? 'secondary' : 'outline'
                    }>
                      {event.type}
                    </Badge>
                  </Box>
                ))}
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
