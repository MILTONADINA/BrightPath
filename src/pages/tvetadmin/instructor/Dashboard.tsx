import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BuildIcon from "@mui/icons-material/Build";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useTVETInstructorUnits, useTVETPendingAssessments, useInstructorPendingLogbooks, useInstructorTraineeCount } from "@/hooks/useTvet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "react-i18next";

export default function InstructorDashboard() {
  const { t } = useTranslation('pages');
  const { user, tenantId, error: authError } = useAuth();
  const [activeTab, setActiveTab] = useState("units");

  // Use hooks instead of inline queries
  const { data: myUnits, isLoading: myUnitsLoading, error: myUnitsError } = useTVETInstructorUnits(tenantId, user?.id);
  const { data: pendingAssessments, error: pendingAssessmentsError } = useTVETPendingAssessments(tenantId, user?.id);
  const { data: pendingLogbooks, error: pendingLogbooksError } = useInstructorPendingLogbooks(tenantId);
  const { data: traineeCount, error: traineeCountError } = useInstructorTraineeCount(tenantId, user?.id);

  const statCards = [
    { label: "My Units", value: myUnits?.length || 0, icon: MenuBookIcon, color: "text-blue-600" },
    { label: "My Trainees", value: traineeCount || 0, icon: PeopleIcon, color: "text-green-600" },
    { label: "Pending Assessments", value: pendingAssessments || 0, icon: AssignmentTurnedInIcon, color: "text-orange-600" },
    { label: "Logbooks to Review", value: pendingLogbooks || 0, icon: DescriptionIcon, color: "text-purple-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Instructor Dashboard</h1>
          <p className="text-muted-foreground">
            Manage your competency units and trainee assessments
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <CalendarTodayIcon className="mr-2 h-4 w-4" />
            Workshop Schedule
          </Button>
          <Button>
            <AssignmentTurnedInIcon className="mr-2 h-4 w-4" />
            Assess Trainee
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
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="units">My Units</TabsTrigger>
          <TabsTrigger value="assessments">Assessments</TabsTrigger>
          <TabsTrigger value="logbooks">Logbook Review</TabsTrigger>
          <TabsTrigger value="workshop">Workshop</TabsTrigger>
        </TabsList>

        <TabsContent value="units" className="space-y-4">
          {unitsLoading ? (
            <Card>
              <CardContent className="py-8 text-center">Loading units...</CardContent>
            </Card>
          ) : myUnits && myUnits.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {myUnits.map((assignment: UnitAssignment) => (
                <Card key={assignment.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">
                          {assignment.unit?.name || "Unit"}
                        </CardTitle>
                        <CardDescription>
                          {assignment.unit?.code || "N/A"}
                        </CardDescription>
                      </div>
                      {assignment.is_primary && (
                        <Badge>Primary</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {assignment.unit?.description?.substring(0, 100) || "No description"}...
                      </p>
                    </div>

                    {/* Quick Stats */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 bg-muted rounded">
                        <p className="text-lg font-bold">-</p>
                        <p className="text-xs text-muted-foreground">Trainees</p>
                      </div>
                      <div className="p-2 bg-muted rounded">
                        <p className="text-lg font-bold">-</p>
                        <p className="text-xs text-muted-foreground">Passed</p>
                      </div>
                      <div className="p-2 bg-muted rounded">
                        <p className="text-lg font-bold">-</p>
                        <p className="text-xs text-muted-foreground">Pending</p>
                      </div>
                    </div>

                    <Button variant="outline" className="w-full">
                      <PeopleIcon className="mr-2 h-4 w-4" />
                      View Trainees
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <MenuBookIcon className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">No Units Assigned</h3>
                <p className="text-muted-foreground">
                  You don't have any competency units assigned yet.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="assessments">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AssignmentTurnedInIcon className="h-5 w-5" />
                Competency Assessments
              </CardTitle>
              <CardDescription>Assess trainee competencies</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <Button variant="outline" className="h-20 flex-col">
                    <AccessTimeIcon className="h-6 w-6 mb-2 text-yellow-600" />
                    <span>Pending ({pendingAssessments || 0})</span>
                  </Button>
                  <Button variant="outline" className="h-20 flex-col">
                    <CheckCircleIcon className="h-6 w-6 mb-2 text-green-600" />
                    <span>Completed</span>
                  </Button>
                  <Button variant="outline" className="h-20 flex-col">
                    <CancelIcon className="h-6 w-6 mb-2 text-red-600" />
                    <span>Failed</span>
                  </Button>
                </div>
                <p className="text-muted-foreground">
                  Select a unit from "My Units" to assess trainees.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logbooks">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DescriptionIcon className="h-5 w-5" />
                Logbook Review
              </CardTitle>
              <CardDescription>Review trainee attachment logbooks</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingLogbooks && pendingLogbooks > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 border rounded-lg bg-yellow-50">
                    <div className="flex items-center gap-3">
                      <AccessTimeIcon className="h-6 w-6 text-yellow-600" />
                      <div>
                        <p className="font-medium">{pendingLogbooks} logbook entries pending review</p>
                        <p className="text-sm text-muted-foreground">
                          Supervisor-approved entries awaiting your verification
                        </p>
                      </div>
                    </div>
                    <Button>Review Now</Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p>All logbooks reviewed!</p>
                  <p className="text-sm">No pending logbook entries</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workshop">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BuildIcon className="h-5 w-5" />
                Workshop Schedule
              </CardTitle>
              <CardDescription>Practical session schedule and equipment</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <CalendarTodayIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                {/* <p>Workshop scheduling coming soon</p> */}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
