/**
 * Completeness Verification - Exam Officer
 * Track grade entry status across all assessments, classes, and subjects
 */

import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchTermsForCompleteness,
  fetchClassesForCompleteness,
  fetchSubjectsForCompleteness,
  fetchGradeCompletenessData,
  fetchMissingGrades,
  type AssessmentCompletion,
  type MissingGrade,
} from "@/lib/api/exams";
import { CompletenessFilters } from "./CompletenessFilters";
import { CompletenessTable } from "./CompletenessTable";

const CompletenessCheck = () => {
  const { profile } = useAuth();
  const [selectedTermId, setSelectedTermId] = useState<string>("current");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [missingGradesOpen, setMissingGradesOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentCompletion | null>(null);
  const [missingGrades, setMissingGrades] = useState<MissingGrade[]>([]);

  // INV-TRUTH-001: a failed terms read silently DISABLES the completeness query
  // below (no `currentTermId`), which leaves `isLoading` false and every stat at
  // zero — the same false sign-off by another route. Keep its error.
  const { data: terms, error: termsError, refetch: refetchTerms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: () => fetchTermsForCompleteness(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  const currentTermId = terms?.find((t) => t.is_current)?.id || terms?.[0]?.id;

  const { data: classes } = useQuery({
    queryKey: ["classes", profile?.tenant_id],
    queryFn: () => fetchClassesForCompleteness(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  const { data: subjects } = useQuery({
    queryKey: ["subjects", profile?.tenant_id],
    queryFn: () => fetchSubjectsForCompleteness(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  const {
    data: completionData,
    isLoading,
    error: completenessError,
    refetch: refetchCompleteness,
  } = useQuery({
    queryKey: ["completeness-data", profile?.tenant_id, selectedTermId, currentTermId],
    queryFn: () => {
      const termId = selectedTermId === "current" ? currentTermId : selectedTermId;
      if (!termId) return [];
      return fetchGradeCompletenessData(profile?.tenant_id || "", termId);
    },
    enabled: !!profile?.tenant_id && (!!currentTermId || selectedTermId !== "current"),
  });

  const filteredData = useMemo(() => {
    if (!completionData) return [];
    return completionData.filter((item) => {
      if (selectedClassId !== "all" && item.class_section_id !== selectedClassId) return false;
      if (selectedSubjectId !== "all" && item.subject_id !== selectedSubjectId) return false;
      return true;
    });
  }, [completionData, selectedClassId, selectedSubjectId]);

  const stats = useMemo(() => {
    if (!filteredData || filteredData.length === 0) {
      return { total: 0, complete: 0, incomplete: 0, avgRate: 0 };
    }
    const complete = filteredData.filter((d) => d.is_complete).length;
    const avgRate = filteredData.reduce((sum, d) => sum + d.completion_rate, 0) / filteredData.length;
    return {
      total: filteredData.length,
      complete,
      incomplete: filteredData.length - complete,
      avgRate: Math.round(avgRate),
    };
  }, [filteredData]);

  const handleViewMissing = async (item: AssessmentCompletion) => {
    setSelectedAssessment(item);
    // A rejected fetch left `missingGradesOpen` false, so "View Missing" looked
    // like a dead button (INV-TRUTH-003) and the officer had no idea the lookup
    // had failed. Report the failure; keep the dialog closed rather than opening
    // it over a stale/empty list that would read as "all grades entered".
    try {
      const missing = await fetchMissingGrades(
        profile?.tenant_id || "",
        item.assessment_id,
        item.subject_id,
        item.class_section_id
      );
      setMissingGrades(missing);
      setMissingGradesOpen(true);
    } catch {
      toast.error("Couldn't load the missing-grade list. Please try again.");
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  // INV-TRUTH-001: `stats` collapses to {total:0, complete:0, incomplete:0,
  // avgRate:0} whenever `filteredData` is empty — including when the read FAILED.
  // "Incomplete: 0 / Average Completion 0%" is the exam officer's sign-off tile,
  // so an outage must never render it. Distinct error state + retry instead.
  const readError = completenessError || termsError;
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="Completeness Verification"
          description="Track grade entry status and identify missing grades"
        />
        <ErrorState
          error={readError}
          retry={() => { void refetchTerms(); void refetchCompleteness(); }}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Completeness Verification"
        description="Track grade entry status and identify missing grades"
      />

      <CompletenessFilters
        terms={terms}
        classes={classes}
        subjects={subjects}
        selectedTermId={selectedTermId}
        selectedClassId={selectedClassId}
        selectedSubjectId={selectedSubjectId}
        onTermChange={setSelectedTermId}
        onClassChange={setSelectedClassId}
        onSubjectChange={setSelectedSubjectId}
      />

      {/* Summary Stats */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>Total Combinations</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>Complete</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{stats.complete}</Box>
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>Incomplete</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{stats.incomplete}</Box>
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>Average Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.avgRate}%</Box>
              <Progress value={stats.avgRate} sx={{ height: 8 }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      <CompletenessTable filteredData={filteredData} onViewMissing={(e) => { void handleViewMissing(e); }} />

      {/* Missing Grades Dialog */}
      <Dialog open={missingGradesOpen} onOpenChange={setMissingGradesOpen}>
        <DialogContent maxWidth="sm">
          <DialogHeader>
            <DialogTitle>Missing Grades</DialogTitle>
            <DialogDescription>
              {selectedAssessment?.assessment_name} - {selectedAssessment?.class_name} - {selectedAssessment?.subject_name}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
            {missingGrades.length === 0 ? (
              <Box component="p" sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
                All grades have been entered
              </Box>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Admission #</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {missingGrades.map((student) => (
                    <TableRow key={student.student_id}>
                      <TableCell>{student.student_name}</TableCell>
                      <TableCell>{student.admission_number}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default CompletenessCheck;
