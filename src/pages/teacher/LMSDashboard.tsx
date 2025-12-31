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
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { format, formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Progress } from "@/components/ui/progress";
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

interface Assignment {
  id: string;
  title: string;
  due_date: string | null;
  is_published: boolean;
  created_at: string;
  max_score: number;
  submission_count?: number;
  graded_count?: number;
}

interface ForumActivity {
  id: string;
  title: string;
  post_count: number;
  last_activity: string;
}

const LMSDashboard = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");

  // Fetch LMS stats
  const { data: stats, isLoading: statsLoading } = useQuery<LMSStats>({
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

      // Get assignments count
      const { count: assignmentCount } = await supabase
        .from("lms_assignments")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("created_by", user.id);

      // Get submission stats
      const { data: submissions } = await supabase
        .from("assignment_submissions")
        .select("status, assignment_id, lms_assignments!inner(created_by)")
        .eq("tenant_id", profile.tenant_id)
        .eq("lms_assignments.created_by", user.id);

      const pending = submissions?.filter((s) => s.status === "submitted").length || 0;
      const graded = submissions?.filter((s) => s.status === "graded").length || 0;

      // Get forums count
      const { count: forumCount } = await supabase
        .from("discussion_forums")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("created_by", user.id);

      // Get materials count
      const { count: materialCount } = await supabase
        .from("course_materials")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("uploaded_by", user.id);

      return {
        totalAssignments: assignmentCount || 0,
        pendingSubmissions: pending,
        gradedSubmissions: graded,
        totalForums: forumCount || 0,
        totalMaterials: materialCount || 0,
        recentActivity: pending + graded,
      };
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Fetch recent assignments
  const { data: recentAssignments, isLoading: assignmentsLoading } = useQuery({
    queryKey: ["lms-recent-assignments", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("lms_assignments")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .eq("created_by", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (error) throw error;
      return data as Assignment[];
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  // Fetch forum activity
  const { data: forumActivity, isLoading: forumsLoading } = useQuery({
    queryKey: ["lms-forum-activity", user?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("discussion_forums")
        .select(`
          id,
          title,
          created_at,
          forum_posts(id, created_at)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("created_by", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (error) throw error;

      return (data || []).map((forum) => ({
        id: forum.id,
        title: forum.title,
        post_count: forum.forum_posts?.length || 0,
        last_activity:
          forum.forum_posts?.length > 0
            ? forum.forum_posts.sort(
                (a: { created_at: string }, b: { created_at: string }) =>
                  new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              )[0].created_at
            : forum.created_at,
      })) as ForumActivity[];
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });

  const isLoading = statsLoading || assignmentsLoading || forumsLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  const submissionProgress =
    stats && stats.pendingSubmissions + stats.gradedSubmissions > 0
      ? (stats.gradedSubmissions / (stats.pendingSubmissions + stats.gradedSubmissions)) * 100
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="LMS Dashboard"
          description="Overview of your learning management activities"
        />
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate("/teacher/materials")}>
            <MenuBookIcon className="mr-2 h-4 w-4" />
            Materials
          </Button>
          <Button onClick={() => navigate("/teacher/assignments/create")}>
            <AddIcon className="mr-2 h-4 w-4" />
            New Assignment
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <AssignmentIcon className="h-4 w-4" />
              Assignments
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats?.totalAssignments || 0}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <PendingIcon className="h-4 w-4 text-warning" />
              Pending Grading
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-warning">
              {stats?.pendingSubmissions || 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <ForumIcon className="h-4 w-4" />
              Discussion Forums
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats?.totalForums || 0}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <MenuBookIcon className="h-4 w-4" />
              Course Materials
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats?.totalMaterials || 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Grading Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GradeIcon className="h-5 w-5" />
            Grading Progress
          </CardTitle>
          <CardDescription>
            {stats?.gradedSubmissions || 0} of{" "}
            {(stats?.pendingSubmissions || 0) + (stats?.gradedSubmissions || 0)} submissions
            graded
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={submissionProgress} className="h-3" />
          <div className="flex justify-between mt-2 text-sm text-muted-foreground">
            <span>
              <AssignmentTurnedInIcon className="h-4 w-4 inline mr-1 text-success" />
              {stats?.gradedSubmissions || 0} Graded
            </span>
            <span>
              <PendingIcon className="h-4 w-4 inline mr-1 text-warning" />
              {stats?.pendingSubmissions || 0} Pending
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Tabbed Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Recent Assignments</TabsTrigger>
          <TabsTrigger value="forums">Forum Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AssignmentIcon className="h-5 w-5" />
                Recent Assignments
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentAssignments && recentAssignments.length > 0 ? (
                <div className="space-y-4">
                  {recentAssignments.map((assignment) => (
                    <div
                      key={assignment.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{assignment.title}</h3>
                          <Badge variant={assignment.is_published ? "default" : "secondary"}>
                            {assignment.is_published ? "Published" : "Draft"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <GradeIcon className="h-3 w-3" />
                            Max: {assignment.max_score} pts
                          </span>
                          {assignment.due_date && (
                            <span className="flex items-center gap-1">
                              <CalendarTodayIcon className="h-3 w-3" />
                              Due: {format(new Date(assignment.due_date), "MMM d, yyyy")}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/teacher/assignments/${assignment.id}`)}
                      >
                        <VisibilityIcon className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <AssignmentIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No assignments yet</p>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => navigate("/teacher/assignments/create")}
                  >
                    Create Your First Assignment
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="forums" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ForumIcon className="h-5 w-5" />
                Discussion Forums
              </CardTitle>
            </CardHeader>
            <CardContent>
              {forumActivity && forumActivity.length > 0 ? (
                <div className="space-y-4">
                  {forumActivity.map((forum) => (
                    <div
                      key={forum.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex-1">
                        <h3 className="font-medium">{forum.title}</h3>
                        <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                          <span>{forum.post_count} posts</span>
                          <span>
                            Last activity:{" "}
                            {formatDistanceToNow(new Date(forum.last_activity), {
                              addSuffix: true,
                            })}
                          </span>
                        </div>
                      </div>
                      <Button size="sm" variant="ghost">
                        <VisibilityIcon className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <ForumIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No discussion forums yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default LMSDashboard;
