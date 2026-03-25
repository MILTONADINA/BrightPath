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
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import Box from "@mui/material/Box";

const SecondaryPrincipalDashboard: React.FC = () => {
  const { profile } = useAuth();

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
      title: 'Mean Grade', 
      value: '-',
      icon: EmojiEventsIcon,
      color: 'text-purple-500',
      bgColor: 'bg-purple-50'
    },
    { 
      title: 'Uni. Admissions', 
      value: '0%',
      icon: BusinessIcon,
      color: 'text-orange-500',
      bgColor: 'bg-orange-50'
    }
  ];

  // Subject combinations (streams)
  const subjectCombinations = [
    { name: 'Sciences', code: 'SCI', students: 120, subjects: 'Phy, Chem, Bio, Math' },
    { name: 'Arts', code: 'ART', students: 85, subjects: 'Hist, Geo, CRE, Kis' },
    { name: 'Commerce', code: 'COM', students: 95, subjects: 'Bus, Acc, Econ, Math' },
    { name: 'Technical', code: 'TEC', students: 45, subjects: 'DnT, CS, Math, Physics' }
  ];

  // Form ranking (simulated)
  const formRanking = [
    { form: 'Form 4', meanScore: 62.5, topStream: 'Form 4A', improvement: '+2.3' },
    { form: 'Form 3', meanScore: 58.2, topStream: 'Form 3B', improvement: '+1.8' },
    { form: 'Form 2', meanScore: 55.8, topStream: 'Form 2A', improvement: '+0.5' },
    { form: 'Form 1', meanScore: 52.3, topStream: 'Form 1C', improvement: '+3.1' }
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

  // University application stats (simulated)
  const universityStats = [
    { university: 'University of Nairobi', applications: 45, accepted: 38 },
    { university: 'Kenyatta University', applications: 52, accepted: 44 },
    { university: 'Strathmore University', applications: 28, accepted: 22 },
    { university: 'JKUAT', applications: 35, accepted: 30 },
    { university: 'Moi University', applications: 22, accepted: 18 }
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            Secondary School Dashboard
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Principal Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </Box>
        </div>
        <Box sx={{ mt: { md: 0 } ,  mt: 2, display: 'flex', gap: 1 }}>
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

      <Tabs defaultValue="academic">
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <TabsTrigger value="academic">Academic Overview</TabsTrigger>
          <TabsTrigger value="university">University Admissions</TabsTrigger>
          <TabsTrigger value="actions">Quick Actions</TabsTrigger>
        </TabsList>

        <TabsContent value="academic" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Subject Combinations */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MenuBookIcon sx={{ height: 20, width: 20 }} />
                Subject Combinations
              </CardTitle>
              <CardDescription>Student distribution by subject stream</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                {subjectCombinations.map((combo) => (
                  <Box 
                    key={combo.code} className="border-2 hover:border-primary/50" sx={{  transition: 'color 150ms, background-color 150ms' ,  p: 2, borderRadius: '8px'  }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                      <Box component="span" sx={{ fontWeight: 700, fontSize: '1.125rem' }}>{combo.name}</Box>
                      <Badge>{combo.code}</Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{combo.students}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>{combo.subjects}</Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>

          {/* Form Performance */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                Form Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {formRanking.map((form) => (
                  <Box key={form.form} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ width: '64px', fontWeight: 700, fontSize: '1.125rem' }}>{form.form}</Box>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.875rem' }}>Top Stream: {form.topStream}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'success.main' }}>↑ {form.improvement}</Box>
                      </div>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{form.meanScore}%</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Mean Score</Box>
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="university" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* University Applications */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BusinessIcon sx={{ height: 20, width: 20 }} />
                University Application Tracker
              </CardTitle>
              <CardDescription>Form 4 students' university applications</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {universityStats.map((uni) => (
                  <Box key={uni.university} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{uni.university}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {uni.applications} applications
                      </Box>
                    </div>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'success.main' }}>{uni.accepted}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Accepted</Box>
                      </Box>
                      <Badge variant="outline">
                        {Math.round((uni.accepted / uni.applications) * 100)}% success
                      </Badge>
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>

          {/* KUCCPS Summary */}
          <Card>
            <CardHeader>
              <CardTitle>KUCCPS/JAAB Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, textAlign: 'center' }}>
                <Box sx={{ p: 2, bgcolor: 'green.50', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>156</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>University Placements</Box>
                </Box>
                <Box sx={{ p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>42</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>College Placements</Box>
                </Box>
                <Box sx={{ p: 2, bgcolor: 'purple.50', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'secondary.main' }}>18</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>TVET Placements</Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="actions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common secondary school management tasks</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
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
                  { event: 'KCSE Registration Deadline', date: 'Jan 15', type: 'deadline' },
                  { event: 'Form 4 Mock Exams', date: 'Jan 20-31', type: 'exam' },
                  { event: 'Career Day', date: 'Feb 5', type: 'event' },
                  { event: 'University Fair', date: 'Feb 12', type: 'event' },
                  { event: 'Parent-Teacher Meeting', date: 'Feb 20', type: 'meeting' }
                ].map((event) => (
                  <Box key={event.event} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{event.event}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{event.date}</Box>
                    </div>
                    <Badge variant={
                      event.type === 'deadline' ? 'destructive' :
                      event.type === 'exam' ? 'default' : 'outline'
                    }>
                      {event.type}
                    </Badge>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default SecondaryPrincipalDashboard;
