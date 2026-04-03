/**
 * Parent View Grades Flow
 * Matches specification: Term selector, subject list with assessments, scores/grades/remarks,
 * overall report card PDF generation, release status checking
 */

import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import DownloadIcon from "@mui/icons-material/Download";
import MailIcon from "@mui/icons-material/Mail";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { usePerformanceTrends } from "@/hooks/useAdvancedAnalytics";
import { TrendChart } from "@/components/analytics/TrendChart";
import { studentPortalService } from "@/lib/api/student-portal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { supabase } from "@/lib/api/supabase";
import { useSendReportCardEmail } from "@/hooks/useNotifications";
import Box from "@mui/material/Box";
import { ReportCardEmailDialog } from "@/components/parent/ReportCardEmailDialog";
import {
  GradesSummary,
  computeSubjectPerformance,
  calculateLetterGrade,
} from "@/components/parent/GradesSummary";

export default function ParentGrades() {
  const { profile } = useAuth();
  const { data: children, isLoading: childrenLoading } = useChildrenForParent(
    profile?.id || ""
  );
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>(undefined);
  const [selectedTermId, setSelectedTermId] = useState<string | undefined>(undefined);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const sendReportCardEmail = useSendReportCardEmail();

  // Auto-select first child
  useEffect(() => {
    if (children && children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  // Get terms
  const { data: terms, isLoading: termsLoading } = useQuery({
    queryKey: ["terms", profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return studentPortalService.getTerms(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Auto-select current term
  useEffect(() => {
    if (terms && terms.length > 0 && !selectedTermId) {
      const currentTerm = terms.find((t) => t.is_current);
      setSelectedTermId(currentTerm?.id || terms[0].id);
    }
  }, [terms, selectedTermId]);

  const { data: performanceTrends } = usePerformanceTrends(selectedChildId, undefined);

  const { data: grades, isLoading: gradesLoading } = useQuery({
    queryKey: ["parent-grades", selectedChildId, selectedTermId],
    queryFn: async () => {
      if (!selectedChildId || !selectedTermId) return [];
      return studentPortalService.getStudentGrades(selectedChildId, selectedTermId);
    },
    enabled: !!selectedChildId && !!selectedTermId,
  });

  const subjectPerformance = computeSubjectPerformance(grades);

  const overallAverage =
    subjectPerformance.length > 0
      ? subjectPerformance.reduce((sum, s) => sum + s.average, 0) / subjectPerformance.length
      : 0;

  const overallGrade = calculateLetterGrade(overallAverage);

  const handleGenerateReportCard = async () => {
    if (!selectedChildId || !selectedTermId) {
      toast.error("Please select a child and term");
      return;
    }

    toast.info("Generating report card...");

    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-report-card",
        { body: { studentId: selectedChildId, termId: selectedTermId } }
      );
      if (error) throw error;

      const sanitized = (data as string).replace(
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        ""
      );

      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(sanitized);
        printWindow.document.close();
        toast.success("Report card generated successfully");
      } else {
        const blob = new Blob([sanitized], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const { downloadFile } = await import("@/lib/utils/download");
        downloadFile(url, `report-card-${selectedChildId}.html`);
        URL.revokeObjectURL(url);
        toast.success("Report card downloaded");
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      toast.error(`Failed to generate report card: ${errorMessage}`);
    }
  };

  const isLoading = childrenLoading || termsLoading || gradesLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const selectedChild = children?.find((c) => c.id === selectedChildId);
  const selectedTerm = terms?.find((t) => t.id === selectedTermId);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="View Grades"
        description="Track your child's academic performance"
      />

      {/* Child and Term Selectors */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {children && children.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Select Child</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={selectedChildId || ""} onValueChange={setSelectedChildId}>
                <SelectTrigger sx={{ minHeight: '44px' }}>
                  <SelectValue placeholder="Select a child" />
                </SelectTrigger>
                <SelectContent>
                  {children.map((child) => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.profiles?.full_name} ({child.admission_number})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Select Term</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedTermId || ""} onValueChange={setSelectedTermId}>
              <SelectTrigger sx={{ minHeight: '44px' }}>
                <SelectValue placeholder="Select a term" />
              </SelectTrigger>
              <SelectContent>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name} {term.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </Box>

      {selectedChildId && selectedTermId && (
        <>
          {/* Overall Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Overall Performance</span>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button onClick={handleGenerateReportCard} variant="outline">
                    <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Generate Report Card
                  </Button>
                  <Button onClick={() => setEmailDialogOpen(true)} variant="outline">
                    <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Email
                  </Button>
                </Box>
              </CardTitle>
              <CardDescription>
                {selectedChild?.profiles?.full_name} - {selectedTerm?.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Overall Average</Box>
                  <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>{overallAverage.toFixed(1)}%</Box>
                </Box>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Overall Grade</Box>
                  <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>{overallGrade}</Box>
                </Box>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Subjects</Box>
                  <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>{subjectPerformance.length}</Box>
                </Box>
              </Box>
              <Box sx={{ mt: 2 }}>
                <Progress value={overallAverage} sx={{ height: 12 }} />
              </Box>
            </CardContent>
          </Card>

          {/* Subject Performance */}
          <GradesSummary
            subjectPerformance={subjectPerformance}
            isCurrent={selectedTerm?.is_current}
          />

          {/* Performance Trends */}
          {performanceTrends && performanceTrends.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                  Academic Performance Trends
                </CardTitle>
                <CardDescription>Performance over time across all terms</CardDescription>
              </CardHeader>
              <CardContent>
                <TrendChart
                  title="Performance Over Time"
                  description="Average performance across terms"
                  data={performanceTrends.flatMap((item) =>
                    item.dates.map((date, index) => ({
                      date: format(new Date(date), "MMM yyyy"),
                      value: item.scores[index] || 0,
                    }))
                  )}
                  dataKey="value"
                  xAxisKey="date"
                />
              </CardContent>
            </Card>
          )}

          {/* Release Status Info */}
          {grades && grades.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccessTimeIcon sx={{ height: 20, width: 20 }} />
                  Grade Release Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Released Grades:</Box>
                    <Badge variant="default">
                      {grades.filter((g) => g.assessments?.is_published === true).length} / {grades.length}
                    </Badge>
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Only released grades are visible. Grades still in draft or verification are hidden.
                  </Box>
                </Box>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Email Report Card Dialog */}
      <ReportCardEmailDialog
        open={emailDialogOpen}
        onOpenChange={setEmailDialogOpen}
        selectedChildId={selectedChildId}
        selectedTermId={selectedTermId}
        studentName={selectedChild?.profiles?.full_name}
        sendReportCardEmail={sendReportCardEmail}
      />
    </Box>
  );
}
