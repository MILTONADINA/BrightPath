/** Principal Grade Release Page — Final "Publish" step for academic reports */
import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { principalPortalService } from "@/lib/api/principal-portal";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { computeReleaseStats } from "./gradeReleaseUtils";
import { GradeReleaseChecklist } from "./GradeReleaseChecklist";
import { formatDbDate } from "@/lib/db-calendar-date";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";

const GradeRelease = () => {
  const { profile } = useAuth();
  const { locale } = useTenantConfig();
  const queryClient = useQueryClient();
  const [selectedAssessments, setSelectedAssessments] = useState<Set<string>>(new Set());
  // R121-35 / INV-TIME-001: current-term selection is a tenant calendar-day decision.
  const today = tenantToday(locale.timezone);

  // Get current term
  const { data: currentTerm } = useQuery({
    queryKey: ["current-term", profile?.tenant_id, today],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return principalPortalService.getCurrentTerm(profile.tenant_id, today);
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch EVERY assessment for the current term. getTermAssessmentsForRelease
  // walks the paginated endpoint to completion and throws if the server ever
  // omits its page metadata, so a partial term surfaces as a failed query
  // instead of a short list that looks complete.
  const {
    data: assessments,
    isLoading: assessmentsLoading,
    isError: assessmentsFailed,
    refetch: refetchAssessments,
  } = useQuery({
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

  // A failed/incomplete load must never render as a legitimately empty term —
  // otherwise a principal reads "0/0 Released" and treats a broken fetch as
  // "nothing left to release".
  if (assessmentsFailed) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Grade Release" description="Final release step for academic reports" />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Could not load this term&apos;s assessments. Release totals and bulk release are
            unavailable until the full list loads — retry before releasing anything.
          </AlertDescription>
        </Alert>
        <Box>
          <Button variant="outline" onClick={() => { void refetchAssessments(); }}>Retry</Button>
        </Box>
      </Box>
    );
  }

  // Calculate statistics
  const { publishedCount, unpublishedCount, totalCount, progressPercent } = computeReleaseStats(assessments);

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
                    {formatDbDate(currentTerm.start_date, "MMM d")} - {formatDbDate(currentTerm.end_date, "MMM d, yyyy")}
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
      <GradeReleaseChecklist
        currentTerm={currentTerm ?? null}
        totalCount={totalCount}
        gradeStatsLength={gradeStats?.length || 0}
        totalStudents={totalStudents || 0}
        progressPercent={progressPercent}
      />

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
                    onClick={() => !assessment.is_published && toggleAssessment(assessment.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { if (!assessment.is_published) toggleAssessment(assessment.id); })}>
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
                            <span>Due: {formatDbDate(assessment.due_date, "MMM d")}</span>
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
