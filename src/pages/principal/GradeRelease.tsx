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
import { principalPortalService } from "@/lib/api/principal-portal";
import { toast } from "sonner";
import { format } from "date-fns";
import Box from "@mui/material/Box";

const GradeRelease = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [selectedAssessments, setSelectedAssessments] = useState<Set<string>>(new Set());

  // Get current term
  const { data: currentTerm } = useQuery({
    queryKey: ["current-term", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return principalPortalService.getCurrentTerm(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch all assessments for current term
  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["term-assessments-release", currentTerm?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !currentTerm?.id) return [];
      return principalPortalService.getTermAssessmentsForRelease(profile.tenant_id, currentTerm.id);
    },
    enabled: !!profile?.tenant_id && !!currentTerm?.id,
  });

  // Get grade entry statistics per assessment
  const { data: gradeStats } = useQuery({
    queryKey: ["grade-stats", currentTerm?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !currentTerm?.id) return [];
      return principalPortalService.getGradeStats(profile.tenant_id, currentTerm.id);
    },
    enabled: !!profile?.tenant_id && !!currentTerm?.id,
  });

  // Get total students for reference
  const { data: totalStudents } = useQuery({
    queryKey: ["total-students", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return 0;
      return principalPortalService.getTotalActiveStudents(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Bulk publish mutation
  const publishMutation = useMutation({
    mutationFn: async (assessmentIds: string[]) => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");
      return principalPortalService.publishAssessments(profile.tenant_id, assessmentIds);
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Grade Release"
          description="Final release step for academic reports"
        />
        <Button
          onClick={handleRelease}
          disabled={selectedAssessments.size === 0 || publishMutation.isPending}
        >
          <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {publishMutation.isPending
            ? "Releasing..."
            : `Release ${selectedAssessments.size > 0 ? `(${selectedAssessments.size})` : "Grades"}`}
        </Button>
      </Box>

      {/* Current Term Info */}
      {currentTerm && (
        <Card>
          <CardContent sx={{ py: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <SchoolIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{currentTerm.name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {format(new Date(currentTerm.start_date), "MMM d")} - {format(new Date(currentTerm.end_date), "MMM d, yyyy")}
                  </Box>
                </div>
              </Box>
              <Badge variant={publishedCount === totalCount ? "default" : "secondary"}>
                {publishedCount}/{totalCount} Released
              </Badge>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Readiness Checklist */}
      <Card>
        <CardHeader>
          <CardTitle>Release Readiness Checklist</CardTitle>
          <CardDescription>Prerequisites should be satisfied before release</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Current Term Set</Box>
            <Badge variant="outline" sx={{ gap: 0.5 }}>
              {currentTerm ? (
                <><CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} /> Complete</>
              ) : (
                <><ErrorIcon sx={{ height: 12, width: 12, color: 'warning.main' }} /> Not Set</>
              )}
            </Badge>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Assessments Created</Box>
            <Badge variant="outline" sx={{ gap: 0.5 }}>
              {totalCount > 0 ? (
                <><CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} /> {totalCount} assessments</>
              ) : (
                <><ErrorIcon sx={{ height: 12, width: 12, color: 'warning.main' }} /> None</>
              )}
            </Badge>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Grades Entered</Box>
            <Badge variant="outline" sx={{ gap: 0.5 }}>
              {(gradeStats?.length || 0) > 0 ? (
                <><CheckCircleIcon sx={{ height: 12, width: 12, color: 'success.main' }} /> In Progress</>
              ) : (
                <><AccessTimeIcon sx={{ height: 12, width: 12, color: 'warning.main' }} /> Pending</>
              )}
            </Badge>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Active Students</Box>
            <Badge variant="outline" sx={{ gap: 0.5 }}>
              <PeopleIcon sx={{ height: 12, width: 12 }} /> {totalStudents || 0} students
            </Badge>
          </Box>

          {/* Progress Bar */}
          <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Release Progress</Box>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{progressPercent.toFixed(0)}%</Box>
            </Box>
            <Progress value={progressPercent} sx={{ height: 8 }} />
          </Box>
        </CardContent>
      </Card>

      {/* Assessment List */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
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
          </Box>
        </CardHeader>
        <CardContent>
          {!assessments || assessments.length === 0 ? (
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No assessments found for the current term. Create assessments first.
              </AlertDescription>
            </Alert>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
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
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="h3" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                        {assessment.is_published && (
                          <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
                            <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            Released
                          </Badge>
                        )}
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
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
                      </Box>
                    </Box>
                  </div>
                );
              })}
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default GradeRelease;
