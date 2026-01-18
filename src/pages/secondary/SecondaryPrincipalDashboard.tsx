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

const SecondaryPrincipalDashboard: React.FC = () => {
  const { profile } = useAuth();

  // Use existing hook instead of inline queries
  const { data: schoolStats, isLoading, error } = useSchoolStats();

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <SchoolIcon className="h-8 w-8 text-primary" />
            Secondary School Dashboard
          </h1>
          <p className="text-muted-foreground">
            Principal Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <div className="mt-4 md:mt-0 flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/secondary/kcse">
              <GpsFixedIcon className="mr-2 h-4 w-4" />
              KCSE Prep
            </Link>
          </Button>
          <Button asChild>
            <Link to="/secondary/university">
              <BusinessIcon className="mr-2 h-4 w-4" />
              University Apps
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

      <Tabs defaultValue="academic">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="academic">Academic Overview</TabsTrigger>
          <TabsTrigger value="university">University Admissions</TabsTrigger>
          <TabsTrigger value="actions">Quick Actions</TabsTrigger>
        </TabsList>

        <TabsContent value="academic" className="space-y-4">
          {/* Subject Combinations */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MenuBookIcon className="h-5 w-5" />
                Subject Combinations
              </CardTitle>
              <CardDescription>Student distribution by subject stream</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {subjectCombinations.map((combo) => (
                  <div 
                    key={combo.code} 
                    className="p-4 rounded-lg border-2 hover:border-primary/50 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-lg">{combo.name}</span>
                      <Badge>{combo.code}</Badge>
                    </div>
                    <p className="text-3xl font-bold">{combo.students}</p>
                    <p className="text-sm text-muted-foreground mt-1">{combo.subjects}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Form Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                Form Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {formRanking.map((form) => (
                  <div key={form.form} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-16 font-bold text-lg">{form.form}</div>
                      <div>
                        <p className="text-sm">Top Stream: {form.topStream}</p>
                        <p className="text-sm text-green-600">↑ {form.improvement}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold">{form.meanScore}%</p>
                      <p className="text-sm text-muted-foreground">Mean Score</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="university" className="space-y-4">
          {/* University Applications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BusinessIcon className="h-5 w-5" />
                University Application Tracker
              </CardTitle>
              <CardDescription>Form 4 students' university applications</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {universityStats.map((uni) => (
                  <div key={uni.university} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                    <div>
                      <p className="font-medium">{uni.university}</p>
                      <p className="text-sm text-muted-foreground">
                        {uni.applications} applications
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-xl font-bold text-green-600">{uni.accepted}</p>
                        <p className="text-sm text-muted-foreground">Accepted</p>
                      </div>
                      <Badge variant="outline">
                        {Math.round((uni.accepted / uni.applications) * 100)}% success
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* KUCCPS Summary */}
          <Card>
            <CardHeader>
              <CardTitle>KUCCPS/JAAB Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-4 bg-green-50 rounded-lg">
                  <p className="text-3xl font-bold text-green-600">156</p>
                  <p className="text-sm text-muted-foreground">University Placements</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-3xl font-bold text-blue-600">42</p>
                  <p className="text-sm text-muted-foreground">College Placements</p>
                </div>
                <div className="p-4 bg-purple-50 rounded-lg">
                  <p className="text-3xl font-bold text-purple-600">18</p>
                  <p className="text-sm text-muted-foreground">TVET Placements</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="actions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common secondary school management tasks</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {quickActions.map((action) => (
                  <Button 
                    key={action.href} 
                    variant="outline" 
                    className="h-auto py-6 flex flex-col gap-2"
                    asChild
                  >
                    <Link to={action.href}>
                      <action.icon className="h-6 w-6" />
                      <span className="text-sm">{action.label}</span>
                    </Link>
                  </Button>
                ))}
              </div>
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
                  { event: 'KCSE Registration Deadline', date: 'Jan 15', type: 'deadline' },
                  { event: 'Form 4 Mock Exams', date: 'Jan 20-31', type: 'exam' },
                  { event: 'Career Day', date: 'Feb 5', type: 'event' },
                  { event: 'University Fair', date: 'Feb 12', type: 'event' },
                  { event: 'Parent-Teacher Meeting', date: 'Feb 20', type: 'meeting' }
                ].map((event) => (
                  <div key={event.event} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div>
                      <p className="font-medium">{event.event}</p>
                      <p className="text-sm text-muted-foreground">{event.date}</p>
                    </div>
                    <Badge variant={
                      event.type === 'deadline' ? 'destructive' :
                      event.type === 'exam' ? 'default' : 'outline'
                    }>
                      {event.type}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SecondaryPrincipalDashboard;
