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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">HOD TVET Dashboard</h1>
          <p className="text-muted-foreground">
            Manage competency units, instructors, and trade programs
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <BarChartIcon className="mr-2 h-4 w-4" />
            Trade Reports
          </Button>
          <Button>
            <PersonAddIcon className="mr-2 h-4 w-4" />
            Assign Instructor
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "..." : stat.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Units Overview</TabsTrigger>
          <TabsTrigger value="instructors">Instructor Schedule</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MenuBookIcon className="h-5 w-5" />
                Competency Units
              </CardTitle>
              <CardDescription>Units in your trade department</CardDescription>
            </CardHeader>
            <CardContent>
              {unitsLoading ? (
                <p>Loading units...</p>
              ) : units && units.length > 0 ? (
                <div className="space-y-3">
                  {units.map((unit: CompetencyUnit) => {
                    const rates = passRates?.[unit.id];
                    const passRate = rates ? Math.round((rates.passed / rates.total) * 100) : null;

                    return (
                      <div key={unit.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h4 className="font-medium">{unit.name}</h4>
                            <p className="text-sm text-muted-foreground">
                              {unit.code} • {unit.duration_hours} hours
                            </p>
                          </div>
                          <div className="flex gap-2">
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
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {unit.description?.substring(0, 100)}...
                        </p>
                        {passRate !== null && (
                          <Progress value={passRate} className="h-2" />
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <MenuBookIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No competency units found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="instructors">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Instructor Workload
              </CardTitle>
              <CardDescription>Unit assignments and teaching hours</CardDescription>
            </CardHeader>
            <CardContent>
              {instructorWorkload && Object.keys(instructorWorkload).length > 0 ? (
                <div className="space-y-3">
                  {Object.entries(instructorWorkload).map(([instructorId, workload]) => (
                    <div key={instructorId} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                          <PeopleIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-medium">Instructor</p>
                          <p className="text-sm text-muted-foreground">
                            {workload.units} units • {workload.hours} hours
                          </p>
                        </div>
                      </div>
                      <Badge variant={workload.hours <= 20 ? "default" : workload.hours <= 30 ? "secondary" : "destructive"}>
                        {workload.hours <= 20 ? "Available" : workload.hours <= 30 ? "Moderate" : "Heavy"}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <PeopleIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No instructor assignments yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <EmojiEventsIcon className="h-5 w-5" />
                Competency Performance
              </CardTitle>
              <CardDescription>Pass rates and assessment outcomes</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="p-4 border rounded-lg text-center">
                  <div className="text-3xl font-bold text-green-600">
                    {passRates
                      ? Math.round(
                          (Object.values(passRates).reduce((a, b) => a + b.passed, 0) /
                            Object.values(passRates).reduce((a, b) => a + b.total, 0)) *
                            100
                        ) || 0
                      : 0}%
                  </div>
                  <p className="text-sm text-muted-foreground">Overall Pass Rate</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <div className="text-3xl font-bold text-blue-600">
                    {passRates ? Object.values(passRates).reduce((a, b) => a + b.total, 0) : 0}
                  </div>
                  <p className="text-sm text-muted-foreground">Total Assessments</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <div className="text-3xl font-bold text-purple-600">
                    {passRates ? Object.values(passRates).reduce((a, b) => a + b.passed, 0) : 0}
                  </div>
                  <p className="text-sm text-muted-foreground">Competent Outcomes</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DescriptionIcon className="h-5 w-5" />
                Trade Reports
              </CardTitle>
              <CardDescription>Generate department analytics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <EmojiEventsIcon className="h-6 w-6 mb-2" />
                  Competency Report
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <PeopleIcon className="h-6 w-6 mb-2" />
                  Instructor Summary
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <BarChartIcon className="h-6 w-6 mb-2" />
                  Progress Analysis
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
