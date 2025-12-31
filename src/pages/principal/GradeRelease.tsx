/**
 * Principal Grade Release Page
 * Final "Publish" step for academic reports
 * 
 * Shows readiness checklist and allows bulk publishing of assessments
 * for students/parents to view their grades.
 */

import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface Assessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date: string | null;
  is_published: boolean;
  created_at: string;
  terms?: { id: string; name: string } | null;
}

interface GradeStats {
  assessment_id: string;
  entered_count: number;
}

const GradeRelease = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [selectedAssessments, setSelectedAssessments] = useState<Set<string>>(new Set());

  // Get current term
  const { data: currentTerm } = useQuery({
    queryKey: ["current-term", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("terms")
        .select("id, name, start_date, end_date")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_current", true)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch all assessments for current term
  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["term-assessments-release", currentTerm?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !currentTerm?.id) return [];

      const { data, error } = await supabase
        .from("assessments")
        .select(`
          id,
          name,
          type,
          max_marks,
          due_date,
          is_published,
          created_at,
          terms(id, name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("term_id", currentTerm.id)
        .order("name");

      if (error) throw error;
      return (data || []) as Assessment[];
    },
    enabled: !!profile?.tenant_id && !!currentTerm?.id,
  });

  // Get grade entry statistics per assessment
  const { data: gradeStats } = useQuery({
    queryKey: ["grade-stats", currentTerm?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !currentTerm?.id) return [];

      // Get count of grades per assessment
      const { data, error } = await supabase
        .from("grades")
        .select("assessment_id")
        .eq("tenant_id", profile.tenant_id)
        .eq("term_id", currentTerm.id);

      if (error) throw error;

      // Count by assessment
      const counts = new Map<string, number>();
      (data || []).forEach(grade => {
        const count = counts.get(grade.assessment_id) || 0;
        counts.set(grade.assessment_id, count + 1);
      });

      return Array.from(counts.entries()).map(([assessment_id, entered_count]) => ({
        assessment_id,
        entered_count,
      })) as GradeStats[];
    },
    enabled: !!profile?.tenant_id && !!currentTerm?.id,
  });

  // Get total students for reference
  const { data: totalStudents } = useQuery({
    queryKey: ["total-students", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return 0;

      const { count, error } = await supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("enrollment_status", "active");

      if (error) throw error;
      return count || 0;
    },
    enabled: !!profile?.tenant_id,
  });

  // Bulk publish mutation
  const publishMutation = useMutation({
    mutationFn: async (assessmentIds: string[]) => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("assessments")
        .update({ is_published: true })
        .in("id", assessmentIds)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["term-assessments-release"] });
      setSelectedAssessments(new Set());
      toast.success("Grades released successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to release grades: ${err.message}`);
    },
  });

  const toggleAssessment = (id: string) => {
    const newSelected = new Set(selectedAssessments);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedAssessments(newSelected);
  };

  const selectAllUnpublished = () => {
    const unpublished = assessments?.filter(a => !a.is_published).map(a => a.id) || [];
    setSelectedAssessments(new Set(unpublished));
  };

  const handleRelease = () => {
    if (selectedAssessments.size === 0) {
      toast.error("No assessments selected");
      return;
    }
    publishMutation.mutate(Array.from(selectedAssessments));
  };

  const isLoading = assessmentsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  // Calculate statistics
  const publishedCount = assessments?.filter(a => a.is_published).length || 0;
  const unpublishedCount = assessments?.filter(a => !a.is_published).length || 0;
  const totalCount = assessments?.length || 0;
  const progressPercent = totalCount > 0 ? (publishedCount / totalCount) * 100 : 0;

  // Create grade stats lookup
  const gradeStatsMap = new Map(gradeStats?.map(s => [s.assessment_id, s.entered_count]) || []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Grade Release"
          description="Final release step for academic reports"
        />
        <Button
          onClick={handleRelease}
          disabled={selectedAssessments.size === 0 || publishMutation.isPending}
        >
          <SendIcon className="mr-2 h-4 w-4" />
          {publishMutation.isPending
            ? "Releasing..."
            : `Release ${selectedAssessments.size > 0 ? `(${selectedAssessments.size})` : "Grades"}`}
        </Button>
      </div>

      {/* Current Term Info */}
      {currentTerm && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <SchoolIcon className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-medium">{currentTerm.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(currentTerm.start_date), "MMM d")} - {format(new Date(currentTerm.end_date), "MMM d, yyyy")}
                  </p>
                </div>
              </div>
              <Badge variant={publishedCount === totalCount ? "default" : "secondary"}>
                {publishedCount}/{totalCount} Released
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Readiness Checklist */}
      <Card>
        <CardHeader>
          <CardTitle>Release Readiness Checklist</CardTitle>
          <CardDescription>Prerequisites should be satisfied before release</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">Current Term Set</span>
            <Badge variant="outline" className="gap-1">
              {currentTerm ? (
                <><CheckCircleIcon className="h-3 w-3 text-green-600" /> Complete</>
              ) : (
                <><ErrorIcon className="h-3 w-3 text-yellow-600" /> Not Set</>
              )}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Assessments Created</span>
            <Badge variant="outline" className="gap-1">
              {totalCount > 0 ? (
                <><CheckCircleIcon className="h-3 w-3 text-green-600" /> {totalCount} assessments</>
              ) : (
                <><ErrorIcon className="h-3 w-3 text-yellow-600" /> None</>
              )}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Grades Entered</span>
            <Badge variant="outline" className="gap-1">
              {(gradeStats?.length || 0) > 0 ? (
                <><CheckCircleIcon className="h-3 w-3 text-green-600" /> In Progress</>
              ) : (
                <><AccessTimeIcon className="h-3 w-3 text-yellow-600" /> Pending</>
              )}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Active Students</span>
            <Badge variant="outline" className="gap-1">
              <PeopleIcon className="h-3 w-3" /> {totalStudents || 0} students
            </Badge>
          </div>

          {/* Progress Bar */}
          <div className="pt-4 border-t">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Release Progress</span>
              <span className="text-sm text-muted-foreground">{progressPercent.toFixed(0)}%</span>
            </div>
            <Progress value={progressPercent} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Assessment List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <DescriptionIcon className="h-5 w-5" />
                Term Assessments
              </CardTitle>
              <CardDescription>
                Select assessments to release to students and parents
              </CardDescription>
            </div>
            {unpublishedCount > 0 && (
              <Button variant="outline" size="sm" onClick={selectAllUnpublished}>
                Select All Unreleased ({unpublishedCount})
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!assessments || assessments.length === 0 ? (
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                No assessments found for the current term. Create assessments first.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-3">
              {assessments.map((assessment) => {
                const gradesEntered = gradeStatsMap.get(assessment.id) || 0;
                const isSelected = selectedAssessments.has(assessment.id);

                return (
                  <div
                    key={assessment.id}
                    className={`flex items-center gap-4 p-4 border rounded-lg transition-colors ${isSelected ? "bg-primary/5 border-primary" : ""
                      } ${assessment.is_published ? "opacity-60" : "cursor-pointer hover:bg-accent/50"}`}
                    onClick={() => !assessment.is_published && toggleAssessment(assessment.id)}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => !assessment.is_published && toggleAssessment(assessment.id)}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{assessment.name}</h3>
                        {assessment.is_published && (
                          <Badge variant="default" className="bg-green-500">
                            <CheckCircleIcon className="h-3 w-3 mr-1" />
                            Released
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Badge variant="outline">{assessment.type}</Badge>
                        <span>Max: {assessment.max_marks}</span>
                        <span>•</span>
                        <span>{gradesEntered} grades entered</span>
                        {assessment.due_date && (
                          <>
                            <span>•</span>
                            <span>Due: {format(new Date(assessment.due_date), "MMM d")}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default GradeRelease;
