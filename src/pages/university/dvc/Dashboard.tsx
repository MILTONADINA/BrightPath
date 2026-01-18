import { useState } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useDVCStats, useDVCFaculties, useResearchProjects, useThesisSubmissions } from "@/hooks/useUniversity";
import type { Department, Faculty, ResearchProject, ThesisSubmission } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function DVCDashboard() {
  const { t } = useTranslation('pages');
  const { tenantId, error: authError } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");

  // Use hooks instead of inline queries
  const { data: stats, isLoading, error: statsError } = useDVCStats(tenantId);
  const { data: faculties, isLoading: facultiesLoading, error: facultiesError } = useDVCFaculties(tenantId);
  const { data: researchProjects, error: researchProjectsError } = useResearchProjects(tenantId);
  const { data: thesisSubmissions, error: thesisSubmissionsError } = useThesisSubmissions(tenantId);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved":
      case "completed":
        return "bg-green-100 text-green-800";
      case "in_progress":
      case "under_review":
        return "bg-blue-100 text-blue-800";
      case "pending":
      case "submitted":
        return "bg-yellow-100 text-yellow-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const statCards = [
    { label: "Faculties", value: stats?.faculties || 0, icon: BusinessIcon, color: "text-blue-600" },
    { label: "Departments", value: stats?.departments || 0, icon: MenuBookIcon, color: "text-green-600" },
    { label: "Programs", value: stats?.programs || 0, icon: SchoolIcon, color: "text-purple-600" },
    { label: "Students", value: stats?.students || 0, icon: PeopleIcon, color: "text-orange-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">DVC Academic Dashboard</h1>
          <p className="text-muted-foreground">
            Academic oversight, research coordination, and quality assurance
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <BarChartIcon className="mr-2 h-4 w-4" />
            Analytics
          </Button>
          <Button>
            <DescriptionIcon className="mr-2 h-4 w-4" />
            Generate Report
          </Button>
        </div>
      </div>

      {/* Pending Approvals Alert */}
      {stats?.pendingApprovals && stats.pendingApprovals > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <AssignmentTurnedInIcon className="h-5 w-5" />
              {stats.pendingApprovals} Items Pending Approval
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" className="bg-white">
              Review Now
            </Button>
          </CardContent>
        </Card>
      )}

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
          <TabsTrigger value="overview">Academic Overview</TabsTrigger>
          <TabsTrigger value="research">Research</TabsTrigger>
          <TabsTrigger value="thesis">Thesis & Dissertations</TabsTrigger>
          <TabsTrigger value="quality">Quality Assurance</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BusinessIcon className="h-5 w-5" />
                Faculty Overview
              </CardTitle>
              <CardDescription>Academic structure and department distribution</CardDescription>
            </CardHeader>
            <CardContent>
              {facultiesLoading ? (
                <p>Loading faculties...</p>
              ) : faculties && faculties.length > 0 ? (
                <div className="space-y-4">
                  {faculties.map((faculty: Faculty) => (
                    <div key={faculty.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-medium">{faculty.name}</h4>
                          <p className="text-sm text-muted-foreground">{faculty.code}</p>
                        </div>
                        <Badge variant="outline">
                          {faculty.university_departments?.length || 0} departments
                        </Badge>
                      </div>
                      {faculty.university_departments && faculty.university_departments.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {faculty.university_departments.map((dept: Department) => (
                            <Badge key={dept.id} variant="secondary" className="text-xs">
                              {dept.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <BusinessIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No faculties configured</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="research">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <EmojiEventsIcon className="h-5 w-5" />
                Research Projects
              </CardTitle>
              <CardDescription>Active and recent research activities</CardDescription>
            </CardHeader>
            <CardContent>
              {researchProjects && researchProjects.length > 0 ? (
                <div className="space-y-3">
                  {researchProjects.map((project: ResearchProject) => (
                    <div
                      key={project.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{project.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {project.start_date && format(new Date(project.start_date), "MMM yyyy")} - {project.end_date ? format(new Date(project.end_date), "MMM yyyy") : "Ongoing"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {project.funding_amount && (
                          <span className="text-sm font-medium text-green-600">
                            ${project.funding_amount.toLocaleString()}
                          </span>
                        )}
                        <Badge className={getStatusColor(project.status)}>
                          {project.status?.replace("_", " ")}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <EmojiEventsIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No research projects found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="thesis">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DescriptionIcon className="h-5 w-5" />
                Thesis Submissions
              </CardTitle>
              <CardDescription>Recent thesis and dissertation submissions</CardDescription>
            </CardHeader>
            <CardContent>
              {thesisSubmissions && thesisSubmissions.length > 0 ? (
                <div className="space-y-3">
                  {thesisSubmissions.map((thesis: ThesisSubmission) => (
                    <div
                      key={thesis.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{thesis.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {thesis.students?.first_name} {thesis.students?.last_name} • Submitted: {thesis.submission_date && format(new Date(thesis.submission_date), "PP")}
                        </p>
                      </div>
                      <Badge className={getStatusColor(thesis.status)}>
                        {thesis.status?.replace("_", " ")}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <DescriptionIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No thesis submissions found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quality">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                Quality Assurance
              </CardTitle>
              <CardDescription>Academic performance and quality metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Graduation Rate</h4>
                  <div className="text-3xl font-bold text-green-600 mb-2">87%</div>
                  <Progress value={87} className="h-2" />
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Course Completion</h4>
                  <div className="text-3xl font-bold text-blue-600 mb-2">92%</div>
                  <Progress value={92} className="h-2" />
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Research Output</h4>
                  <div className="text-3xl font-bold text-purple-600 mb-2">156</div>
                  <p className="text-sm text-muted-foreground">Publications this year</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Student Satisfaction</h4>
                  <div className="text-3xl font-bold text-orange-600 mb-2">4.2/5</div>
                  <Progress value={84} className="h-2" />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
