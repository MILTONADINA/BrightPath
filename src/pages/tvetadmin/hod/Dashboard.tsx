import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BarChartIcon from "@mui/icons-material/BarChart";
import BuildIcon from "@mui/icons-material/Build";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import {
  useTVETHODStats,
  useTVETCompetencyUnits,
  useTVETInstructorWorkload,
  useTVETCompetencyPassRates,
  useTVETAssignInstructor,
} from "@/hooks/useTvet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface InstructorAssignment { id: string; instructor_id: string; is_primary?: boolean; }
interface CompetencyUnit { id: string; name: string; code?: string; description?: string; duration_hours?: number; instructor_unit_assignments?: InstructorAssignment[]; }

export default function HODTVETDashboard() {
  const { t } = useTranslation('pages');
  const { tenantId, error: authError } = useAuth();
  const { toast, error: toastError } = useToast();
  const [activeTab, setActiveTab] = useState("overview");

  // Use hooks instead of inline queries
  const { data: stats, isLoading, error: statsError } = useTVETHODStats(tenantId);
  const { data: units, isLoading: unitsLoading, error: unitsError } = useTVETCompetencyUnits(tenantId);
  const { data: instructorWorkload, error: instructorWorkloadError } = useTVETInstructorWorkload(tenantId);
  const { data: passRates, error: passRatesError } = useTVETCompetencyPassRates(tenantId);
  const assignInstructorMutation = useTVETAssignInstructor();

  const statCards = [
    { label: "Competency Units", value: stats?.units || 0, icon: MenuBookIcon, color: "text-blue-600" },
    { label: "Instructors", value: stats?.instructors || 0, icon: PeopleIcon, color: "text-green-600" },
    { label: "Active Trainees", value: stats?.trainees || 0, icon: BuildIcon, color: "text-purple-600" },
    { label: "Assessments Done", value: stats?.completedAssessments || 0, icon: EmojiEventsIcon, color: "text-orange-600" },
  ];


  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>HOD TVET Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage competency units, instructors, and trade programs
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Trade Reports
          </Button>
          <Button>
            <PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Assign Instructor
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {isLoading ? "..." : stat.value.toLocaleString()}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Units Overview</TabsTrigger>
          <TabsTrigger value="instructors">Instructor Schedule</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MenuBookIcon sx={{ height: 20, width: 20 }} />
                Competency Units
              </CardTitle>
              <CardDescription>Units in your trade department</CardDescription>
            </CardHeader>
            <CardContent>
              {unitsLoading ? (
                <p>Loading units...</p>
              ) : units && units.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {units.map((unit: CompetencyUnit) => {
                    const rates = passRates?.[unit.id];
                    const passRate = rates ? Math.round((rates.passed / rates.total) * 100) : null;

                    return (
                      <Box key={unit.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                          <div>
                            <Box component="h4" sx={{ fontWeight: 500 }}>{unit.name}</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                              {unit.code} • {unit.duration_hours} hours
                            </Box>
                          </div>
                          <Box sx={{ display: 'flex', gap: 1 }}>
                            <Badge variant="outline">
                              {unit.instructor_unit_assignments?.length || 0} instructors
                            </Badge>
                            {passRate !== null && (
                              <Badge
                                variant={passRate >= 80 ? "default" : passRate >= 60 ? "secondary" : "destructive"}
                              >
                                {passRate}% pass rate
                              </Badge>
                            )}
                          </Box>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                          {unit.description?.substring(0, 100)}...
                        </Box>
                        {passRate !== null && (
                          <Progress value={passRate} sx={{ height: 8 }} />
                        )}
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No competency units found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="instructors">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Instructor Workload
              </CardTitle>
              <CardDescription>Unit assignments and teaching hours</CardDescription>
            </CardHeader>
            <CardContent>
              {instructorWorkload && Object.keys(instructorWorkload).length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {Object.entries(instructorWorkload).map(([instructorId, workload]) => (
                    <Box key={instructorId} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box sx={{ height: '40px', width: '40px', borderRadius: '9999px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <PeopleIcon sx={{ height: 20, width: 20 }} />
                        </Box>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>Instructor</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {workload.units} units • {workload.hours} hours
                          </Box>
                        </div>
                      </Box>
                      <Badge variant={workload.hours <= 20 ? "default" : workload.hours <= 30 ? "secondary" : "destructive"}>
                        {workload.hours <= 20 ? "Available" : workload.hours <= 30 ? "Moderate" : "Heavy"}
                      </Badge>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No instructor assignments yet</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <EmojiEventsIcon sx={{ height: 20, width: 20 }} />
                Competency Performance
              </CardTitle>
              <CardDescription>Pass rates and assessment outcomes</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', textAlign: 'center' }}>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600' }}>
                    {passRates
                      ? Math.round(
                          (Object.values(passRates).reduce((a, b) => a + b.passed, 0) /
                            Object.values(passRates).reduce((a, b) => a + b.total, 0)) *
                            100
                        ) || 0
                      : 0}%
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Overall Pass Rate</Box>
                </Box>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', textAlign: 'center' }}>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'blue.600' }}>
                    {passRates ? Object.values(passRates).reduce((a, b) => a + b.total, 0) : 0}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Assessments</Box>
                </Box>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', textAlign: 'center' }}>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'purple.600' }}>
                    {passRates ? Object.values(passRates).reduce((a, b) => a + b.passed, 0) : 0}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Competent Outcomes</Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
                Trade Reports
              </CardTitle>
              <CardDescription>Generate department analytics</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <EmojiEventsIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Competency Report
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Instructor Summary
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <BarChartIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Progress Analysis
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
