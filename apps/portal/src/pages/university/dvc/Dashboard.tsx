import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";

import DescriptionIcon from "@mui/icons-material/Description";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";

import { useAuth } from "@/contexts/AuthContext";
import { useDVCStats, useDVCFaculties, useResearchProjects, useThesisSubmissions } from "@/hooks/useUniversity";
import type { Department, Faculty, ResearchProject, ThesisSubmission } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/shared/ErrorState";
import { format } from "date-fns";

import Box from "@mui/material/Box";

export default function DVCDashboard() {

  const navigate = useNavigate();
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const [activeTab, setActiveTab] = useState("overview");

  // Use hooks instead of inline queries
  const statsQuery = useDVCStats(tenantId);
  const facultiesQuery = useDVCFaculties(tenantId);
  const researchQuery = useResearchProjects(tenantId);
  const thesisQuery = useThesisSubmissions(tenantId);
  const { data: stats } = statsQuery;
  const { data: faculties } = facultiesQuery;
  const { data: researchProjects } = researchQuery;
  const { data: thesisSubmissions } = thesisQuery;

  const getStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (status) {
      case "approved":
      case "completed":
        return "success";
      case "in_progress":
      case "under_review":
        return "secondary";
      case "pending":
      case "submitted":
        return "warning";
      case "rejected":
        return "destructive";
      default:
        return "outline";
    }
  };

  const statCards = [
    { label: "Faculties", value: stats?.faculties || 0, icon: BusinessIcon, color: "#2563eb" },
    { label: "Departments", value: stats?.departments || 0, icon: MenuBookIcon, color: "#16a34a" },
    { label: "Research Projects", value: stats?.researchProjects || 0, icon: EmojiEventsIcon, color: "#9333ea" },
    { label: "Thesis Submissions", value: stats?.thesisSubmissions || 0, icon: DescriptionIcon, color: "#ea580c" },
  ];

  // getDVCStats returns no pendingApprovals field; derive it from the research
  // and thesis lists already loaded, using the same "awaiting review" statuses.
  const PENDING_STATUSES = ["pending", "submitted", "under_review"];
  const pendingResearch = researchProjects?.filter((p: ResearchProject) => PENDING_STATUSES.includes(p.status ?? "")).length ?? 0;
  const pendingTheses = thesisSubmissions?.filter((t: ThesisSubmission) => PENDING_STATUSES.includes(t.status ?? "")).length ?? 0;
  const pendingApprovals = pendingResearch + pendingTheses;

  const dashboardError = statsQuery.error || facultiesQuery.error || researchQuery.error || thesisQuery.error;
  if (statsQuery.isLoading || facultiesQuery.isLoading || researchQuery.isLoading || thesisQuery.isLoading) {
    return <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}><CircularProgress /></Box>;
  }
  if (dashboardError) {
    return <ErrorState error={dashboardError} title="Failed to load DVC dashboard" retry={() => {
      void Promise.all([statsQuery.refetch(), facultiesQuery.refetch(), researchQuery.refetch(), thesisQuery.refetch()]);
    }} />;
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>DVC Academic Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Academic oversight, research coordination, and quality assurance
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => navigate("/analytics/advanced")}>
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Analytics
          </Button>
          <Button onClick={() => navigate("/reports")}>
            <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Generate Report
          </Button>
        </Box>
      </Box>

      {/* Pending Approvals Alert */}
      {pendingApprovals > 0 && (
        <Card sx={{ bgcolor: 'warning.light', borderColor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
              {pendingApprovals} Items Pending Approval
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: "flex", gap: 1 }}>
              {pendingResearch > 0 && <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("research")}>Review Research ({pendingResearch})</Button>}
              {pendingTheses > 0 && <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("thesis")}>Review Theses ({pendingTheses})</Button>}
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {stat.value.toLocaleString()}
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
              {faculties && faculties.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {faculties.map((faculty: Faculty & { university_departments?: Department[] }) => (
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
                        <Badge variant={getStatusColor(project.status)}>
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
                      <Badge variant={getStatusColor(thesis.status)}>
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
              <Box role="status" sx={{ p: 3, textAlign: "center", color: "text.secondary", border: 1, borderStyle: "dashed", borderColor: "divider", borderRadius: 2 }}>
                Quality metrics are unavailable until an authoritative tenant analytics source is connected.
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
