/**
 * LMS Dashboard Page
 * Overview of Learning Management System activities for teachers
 */

import { useState } from "react";
import AssignmentIcon from "@mui/icons-material/Assignment";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ForumIcon from "@mui/icons-material/Forum";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PendingIcon from "@mui/icons-material/Pending";
import GradeIcon from "@mui/icons-material/Grade";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import VisibilityIcon from "@mui/icons-material/Visibility";
import AddIcon from "@mui/icons-material/Add";
import { LMSStatsCards } from "./LMSStatsCards";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { teacherPortalService } from "@/lib/api/teacher-portal";
import { format, formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";
import { LmsCapabilityGate } from "@/components/lms/LmsCapabilityGate";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

interface LMSStats {
  totalAssignments: number;
  pendingSubmissions: number;
  gradedSubmissions: number;
  totalForums: number;
  totalMaterials: number;
  recentActivity: number;
}

const LMSDashboard = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");

  // Fetch LMS stats
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useQuery<LMSStats>({
    queryKey: ["lms-stats", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) {
        return {
          totalAssignments: 0,
          pendingSubmissions: 0,
          gradedSubmissions: 0,
          totalForums: 0,
          totalMaterials: 0,
          recentActivity: 0,
        };
      }
      return teacherPortalService.getLMSStats(user.id, profile.tenant_id);
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Fetch recent assignments
  const { data: recentAssignments, isLoading: assignmentsLoading, error: assignmentsError, refetch: refetchAssignments } = useQuery({
    queryKey: ["lms-recent-assignments", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];
      return teacherPortalService.getRecentLMSAssignments(user.id, profile.tenant_id);
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Fetch forum activity
  const { data: forumActivity, isLoading: forumsLoading } = useQuery({
    queryKey: ["lms-forum-activity", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];
      return teacherPortalService.getForumActivity(user.id, profile.tenant_id);
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  const isLoading = statsLoading || assignmentsLoading || forumsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 40, width: 256 }} />
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} sx={{ height: 96 }} />
          ))}
        </Box>
        <Skeleton sx={{ height: 384 }} />
      </Box>
    );
  }

  const readError = statsError || assignmentsError;
  // INV-TRUTH-001: failed LMS assignments cannot become no recent work; forums remain explicitly deferred.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="LMS Dashboard" description="Manage your courses, assignments and discussions" />
        <ErrorState error={readError} retry={() => { void Promise.all([refetchStats(), refetchAssignments()]); }} />
      </Box>
    );
  }

  const submissionProgress =
    stats && stats.pendingSubmissions + stats.gradedSubmissions > 0
      ? (stats.gradedSubmissions / (stats.pendingSubmissions + stats.gradedSubmissions)) * 100
      : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="LMS Dashboard"
          description="Overview of your learning management activities"
        />
        <Box sx={{ display: 'flex', gap: 1 }}>
          {/* FR-001: the materials entry is absent unless the profile enables materials. */}
          <LmsCapabilityGate capability="materials" variant="inline">
            <Button variant="outline" onClick={() => { void navigate("/teacher/materials"); }}>
              <MenuBookIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Materials
            </Button>
          </LmsCapabilityGate>
          <Button onClick={() => { void navigate("/teacher/assignments/create"); }}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            New Assignment
          </Button>
        </Box>
      </Box>

      {/* Stats Cards */}
      <LMSStatsCards stats={stats} />

      {/* Grading Progress */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <GradeIcon sx={{ height: 20, width: 20 }} />
            Grading Progress
          </CardTitle>
          <CardDescription>
            {stats?.gradedSubmissions || 0} of{" "}
            {(stats?.pendingSubmissions || 0) + (stats?.gradedSubmissions || 0)} submissions
            graded
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={submissionProgress} sx={{ height: 12 }} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
            <span>
              <AssignmentTurnedInIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5, color: 'success.main' }} />
              {stats?.gradedSubmissions || 0} Graded
            </span>
            <span>
              <PendingIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5, color: 'warning.main' }} />
              {stats?.pendingSubmissions || 0} Pending
            </span>
          </Box>
        </CardContent>
      </Card>

      {/* Tabbed Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Recent Assignments</TabsTrigger>
          <TabsTrigger value="forums">Forum Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ mt: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AssignmentIcon sx={{ height: 20, width: 20 }} />
                Recent Assignments
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentAssignments && recentAssignments.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {recentAssignments.map((assignment) => (
                    <Box
                      key={assignment.id} sx={{  transition: 'color 150ms, background-color 150ms' ,  display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px'  }}>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="h3" sx={{ fontWeight: 500 }}>{assignment.title}</Box>
                          <Badge variant={assignment.is_published ? "default" : "secondary"}>
                            {assignment.is_published ? "Published" : "Draft"}
                          </Badge>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <GradeIcon sx={{ height: 12, width: 12 }} />
                            Max: {assignment.max_score} pts
                          </Box>
                          {assignment.due_date && (
                            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                              <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                              Due: {format(new Date(assignment.due_date), "MMM d, yyyy")}
                            </Box>
                          )}
                        </Box>
                      </Box>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`View ${assignment.title}`}
                        onClick={() => { void navigate(`/teacher/assignments/${assignment.id}/submissions`); }}
                      >
                        <VisibilityIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <AssignmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                  <p>No assignments yet</p>
                  <Button
                    variant="outline"
                    sx={{ mt: 2 }}
                    onClick={() => { void navigate("/teacher/assignments/create"); }}
                  >
                    Create Your First Assignment
                  </Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="forums" sx={{ mt: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ForumIcon sx={{ height: 20, width: 20 }} />
                Discussion Forums
              </CardTitle>
            </CardHeader>
            <CardContent>
              {forumActivity && forumActivity.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {forumActivity.map((forum) => (
                    <Box
                      key={forum.id} sx={{  transition: 'color 150ms, background-color 150ms' ,  display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px'  }}>
                      <Box sx={{ flex: 1 }}>
                        <Box component="h3" sx={{ fontWeight: 500 }}>{forum.title}</Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                          <span>{forum.post_count} posts</span>
                          <span>
                            Last activity:{" "}
                            {formatDistanceToNow(new Date(forum.last_activity), {
                              addSuffix: true,
                            })}
                          </span>
                        </Box>
                      </Box>
                      <Button size="sm" variant="ghost" aria-label={`View ${forum.title}`} onClick={() => { void navigate(`/lms/forums/${forum.id}`); }}>
                        <VisibilityIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <ForumIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                  <p>No discussion forums yet</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default LMSDashboard;
