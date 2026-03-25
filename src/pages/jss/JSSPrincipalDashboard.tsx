import React from 'react';
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import ScienceIcon from "@mui/icons-material/Science";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WorkIcon from "@mui/icons-material/Work";
import { useAuth } from '@/contexts/AuthContext';
import { useSchoolStats } from '@/hooks/useSchoolStats';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
const JSSPrincipalDashboard: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;

  // Use existing hook instead of inline queries
  const { data: schoolStats } = useSchoolStats();

  // Stats cards
  const statsCards = [
    { 
      title: 'Total Students', 
      value: schoolStats?.totalStudents || 0,
      icon: PeopleIcon,
      color: 'text-blue-500',
      bgColor: 'bg-blue-50'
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
      title: 'Attendance', 
      value: `${schoolStats?.attendanceRate || 0}%`,
      icon: AssignmentTurnedInIcon,
      color: 'text-orange-500',
      bgColor: 'bg-orange-50'
    }
  ];

  // Subject pathways for Junior Secondary
  const pathways = [
    { name: 'Sciences Track', students: 85, percentage: 35 },
    { name: 'Arts & Humanities', students: 72, percentage: 30 },
    { name: 'Business Studies', students: 48, percentage: 20 },
    { name: 'Technical Track', students: 36, percentage: 15 }
  ];

  // Quick actions
  const quickActions = [
    { label: 'Subject Streaming', href: '/jss/streaming', icon: MenuBookIcon },
    { label: 'Practical Assessments', href: '/jss/practicals', icon: ScienceIcon },
    { label: 'Clubs & Societies', href: '/jss/clubs', icon: PersonAddIcon },
    { label: 'Career Exploration', href: '/jss/careers', icon: WorkIcon },
    { label: 'BECE Preparation', href: '/jss/bece', icon: SchoolIcon },
    { label: 'View Reports', href: '/reports', icon: TrendingUpIcon }
  ];

  // Form performance
  const formPerformance = [
    { form: 'JSS 1', students: 95, avgScore: 68, topStudent: 'Kwame Asante' },
    { form: 'JSS 2', students: 88, avgScore: 72, topStudent: 'Amara Okonkwo' },
    { form: 'JSS 3', students: 82, avgScore: 75, topStudent: 'Fatima Musa' }
  ];

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
              Junior Secondary Dashboard
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Principal Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </Box>
          </div>
          <Box sx={{ mt: { md: 0 } ,  mt: 2, display: 'flex', gap: 1 }}>
            <Button variant="outline" asChild>
              <Link to="/admin/announcements">Announcements</Link>
            </Button>
            <Button asChild>
              <Link to="/jss/bece">
                <EmojiEventsIcon sx={{ mr: 1, height: 16, width: 16 }} />
                BECE Prep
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
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Main Content */}
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Form Performance */}
          <Card sx={{ gridColumn: { lg: 'span 2' } }}>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                Form Performance
              </CardTitle>
              <CardDescription>Academic overview by form</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {formPerformance.map((form) => (
                  <Box key={form.form} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ width: '64px', fontWeight: 700, fontSize: '1.125rem' }}>{form.form}</Box>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{form.students} students</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem' }}>Top: {form.topStudent}</Box>
                      </div>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{form.avgScore}%</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Avg. Score</Box>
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
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
                {quickActions.map((action) => (
                  <Button 
                    key={action.label} 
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

        {/* Subject Pathways */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MenuBookIcon sx={{ height: 20, width: 20 }} />
              Subject Pathway Distribution
            </CardTitle>
            <CardDescription>Student distribution across academic tracks</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              {pathways.map((pathway) => (
                <Box 
                  key={pathway.name} sx={{ transition: 'color 150ms, background-color 150ms', p: 2, borderRadius: '8px', border: 2, borderColor: 'grey.100', '&:hover': { borderColor: 'primary.light' } }}>
                  <Box component="h4" sx={{ fontWeight: 500 }}>{pathway.name}</Box>
                  <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, mt: 1 }}>{pathway.students}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{pathway.percentage}% of students</Box>
                  <Box sx={{ mt: 1, height: '8px', bgcolor: 'gray.200', borderRadius: '9999px' }}>
                    <Box
                      sx={{ height: 8, bgcolor: 'primary.main', borderRadius: '50%' }}
                      style={{ width: `${pathway.percentage}%` }}
                    />
                  </Box>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>

        {/* Clubs & Activities */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonAddIcon sx={{ height: 20, width: 20 }} />
              Popular Clubs & Societies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              {[
                { name: 'Science Club', members: 45, category: 'academic' },
                { name: 'Debate Society', members: 38, category: 'academic' },
                { name: 'Drama Club', members: 42, category: 'arts' },
                { name: 'Environmental Club', members: 32, category: 'service' },
                { name: 'Music Choir', members: 55, category: 'arts' },
                { name: 'Computer Club', members: 28, category: 'tech' },
                { name: 'Sports Council', members: 24, category: 'sports' },
                { name: 'Young Entrepreneurs', members: 35, category: 'service' }
              ].map((club) => (
                <Box key={club.name} sx={{ p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{club.name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{club.members} members</Box>
                  <Badge variant="outline" sx={{ mt: 1 }}>{club.category}</Badge>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      </Box>
    </>
  );
};

export default JSSPrincipalDashboard;
