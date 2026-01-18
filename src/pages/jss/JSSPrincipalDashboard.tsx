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
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <SchoolIcon className="h-8 w-8 text-indigo-500" />
              Junior Secondary Dashboard
            </h1>
            <p className="text-muted-foreground">
              Principal Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
          <div className="mt-4 md:mt-0 flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/admin/announcements">Announcements</Link>
            </Button>
            <Button asChild>
              <Link to="/jss/bece">
                <EmojiEventsIcon className="mr-2 h-4 w-4" />
                BECE Prep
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
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Form Performance */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                Form Performance
              </CardTitle>
              <CardDescription>Academic overview by form</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {formPerformance.map((form) => (
                  <div key={form.form} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-16 font-bold text-lg">{form.form}</div>
                      <div>
                        <p className="text-sm text-muted-foreground">{form.students} students</p>
                        <p className="text-sm">Top: {form.topStudent}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold">{form.avgScore}%</p>
                      <p className="text-sm text-muted-foreground">Avg. Score</p>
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
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {quickActions.map((action) => (
                  <Button 
                    key={action.label} 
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

        {/* Subject Pathways */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MenuBookIcon className="h-5 w-5" />
              Subject Pathway Distribution
            </CardTitle>
            <CardDescription>Student distribution across academic tracks</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {pathways.map((pathway) => (
                <div 
                  key={pathway.name} 
                  className="p-4 rounded-lg border-2 border-gray-100 hover:border-primary/50 transition-colors"
                >
                  <h4 className="font-medium">{pathway.name}</h4>
                  <p className="text-3xl font-bold mt-2">{pathway.students}</p>
                  <p className="text-sm text-muted-foreground">{pathway.percentage}% of students</p>
                  <div className="mt-2 h-2 bg-gray-200 rounded-full">
                    <div 
                      className="h-2 bg-primary rounded-full" 
                      style={{ width: `${pathway.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Clubs & Activities */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PersonAddIcon className="h-5 w-5" />
              Popular Clubs & Societies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
                <div key={club.name} className="p-3 bg-gray-50 rounded-lg">
                  <p className="font-medium">{club.name}</p>
                  <p className="text-sm text-muted-foreground">{club.members} members</p>
                  <Badge variant="outline" className="mt-2">{club.category}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default JSSPrincipalDashboard;
