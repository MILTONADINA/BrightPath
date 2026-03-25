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
import Box from "@mui/material/Box";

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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>DVC Academic Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Academic oversight, research coordination, and quality assurance
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Analytics
          </Button>
          <Button>
            <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Generate Report
          </Button>
        </Box>
      </Box>

      {/* Pending Approvals Alert */}
      {stats?.pendingApprovals && stats.pendingApprovals > 0 && (
        <Card className="border-orange-200" sx={{ bgcolor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
              {stats.pendingApprovals} Items Pending Approval
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }}>
              Review Now
            </Button>
          </CardContent>
        </Card>
      )}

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
          <TabsTrigger value="overview">Academic Overview</TabsTrigger>
          <TabsTrigger value="research">Research</TabsTrigger>
          <TabsTrigger value="thesis">Thesis & Dissertations</TabsTrigger>
          <TabsTrigger value="quality">Quality Assurance</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BusinessIcon sx={{ height: 20, width: 20 }} />
                Faculty Overview
              </CardTitle>
              <CardDescription>Academic structure and department distribution</CardDescription>
            </CardHeader>
            <CardContent>
              {facultiesLoading ? (
                <p>Loading faculties...</p>
              ) : faculties && faculties.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {faculties.map((faculty: Faculty) => (
                    <Box key={faculty.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                        <div>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{faculty.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{faculty.code}</Box>
                        </div>
                        <Badge variant="outline">
                          {faculty.university_departments?.length || 0} departments
                        </Badge>
                      </Box>
                      {faculty.university_departments && faculty.university_departments.length > 0 && (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                          {faculty.university_departments.map((dept: Department) => (
                            <Badge key={dept.id} variant="secondary" sx={{ fontSize: '0.75rem' }}>
                              {dept.name}
                            </Badge>
                          ))}
                        </Box>
                      )}
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No faculties configured</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="research">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <EmojiEventsIcon sx={{ height: 20, width: 20 }} />
                Research Projects
              </CardTitle>
              <CardDescription>Active and recent research activities</CardDescription>
            </CardHeader>
            <CardContent>
              {researchProjects && researchProjects.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {researchProjects.map((project: ResearchProject) => (
                    <Box
                      key={project.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{project.title}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {project.start_date && format(new Date(project.start_date), "MMM yyyy")} - {project.end_date ? format(new Date(project.end_date), "MMM yyyy") : "Ongoing"}
                        </Box>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {project.funding_amount && (
                          <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>
                            ${project.funding_amount.toLocaleString()}
                          </Box>
                        )}
                        <Badge className={getStatusColor(project.status)}>
                          {project.status?.replace("_", " ")}
                        </Badge>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <EmojiEventsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No research projects found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="thesis">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
                Thesis Submissions
              </CardTitle>
              <CardDescription>Recent thesis and dissertation submissions</CardDescription>
            </CardHeader>
            <CardContent>
              {thesisSubmissions && thesisSubmissions.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {thesisSubmissions.map((thesis: ThesisSubmission) => (
                    <Box
                      key={thesis.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{thesis.title}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {thesis.students?.first_name} {thesis.students?.last_name} • Submitted: {thesis.submission_date && format(new Date(thesis.submission_date), "PP")}
                        </Box>
                      </div>
                      <Badge className={getStatusColor(thesis.status)}>
                        {thesis.status?.replace("_", " ")}
                      </Badge>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No thesis submissions found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quality">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                Quality Assurance
              </CardTitle>
              <CardDescription>Academic performance and quality metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Graduation Rate</Box>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600', mb: 1 }}>87%</Box>
                  <Progress value={87} sx={{ height: 8 }} />
                </Box>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Course Completion</Box>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'blue.600', mb: 1 }}>92%</Box>
                  <Progress value={92} sx={{ height: 8 }} />
                </Box>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Research Output</Box>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'purple.600', mb: 1 }}>156</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Publications this year</Box>
                </Box>
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Student Satisfaction</Box>
                  <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'orange.600', mb: 1 }}>4.2/5</Box>
                  <Progress value={84} sx={{ height: 8 }} />
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
