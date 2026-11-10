import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import BarChartIcon from "@mui/icons-material/BarChart";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchTermsForExamReports,
  fetchClassSections,
  fetchCoursesForReports,
  fetchExamReportStats,
  generatePdfReport,
} from "@/lib/api/exams";
import { downloadBlob } from "@/lib/utils/download";
import { ErrorState } from "@/components/shared/ErrorState";

const ExamReports = () => {
  const { profile } = useAuth();
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");

  // Get terms
  const { data: terms, error: termsError, refetch: refetchTerms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: () => fetchTermsForExamReports(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  // Auto-select current term when terms data arrives
  useEffect(() => {
    if (terms && terms.length > 0 && !selectedTerm) {
      const current = terms.find(t => t.is_current);
      setSelectedTerm(current?.id || terms[0].id);
    }
  }, [terms, selectedTerm]);

  // Get classes
  const { data: classes, error: classesError, refetch: refetchClasses } = useQuery({
    queryKey: ["class-sections", profile?.tenant_id],
    queryFn: () => fetchClassSections(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  // Get courses/subjects
  const { data: courses, error: coursesError, refetch: refetchCourses } = useQuery({
    queryKey: ["courses", profile?.tenant_id],
    queryFn: () => fetchCoursesForReports(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  // Get report statistics
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useQuery({
    queryKey: ["exam-report-stats", selectedTerm, selectedClass, selectedSubject, profile?.tenant_id],
    queryFn: () => fetchExamReportStats(
      profile?.tenant_id || "",
      selectedTerm,
      selectedClass || undefined,
      selectedSubject || undefined
    ),
    enabled: !!selectedTerm && !!profile?.tenant_id,
  });

  const handleExportReport = async () => {
    if (!selectedTerm) {
      toast.error("Please select a term");
      return;
    }

    try {
      toast.info("Generating report...");

      const result = await generatePdfReport(
        selectedTerm,
        selectedClass || undefined,
        selectedSubject || undefined
      );

      downloadBlob(result.blob, result.filename);
      toast.success("Report generated successfully");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      toast.error(`Report generation failed: ${message}`);
    }
  };

  // INV-TRUTH-001: failed report dependencies are not empty selectors or a
  // legitimate no-data preview.
  const readError = termsError || classesError || coursesError || statsError;
  if (readError) return <ErrorState error={readError} title="Failed to load exam reports"
    retry={() => void Promise.all([refetchTerms(), refetchClasses(), refetchCourses(), refetchStats()])} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Exam Reports</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Generate comprehensive exam analysis and export options
        </Box>
      </Box>

      {/* Report Configuration */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BarChartIcon sx={{ height: 20, width: 20 }} />
            Report Generator
          </CardTitle>
          <CardDescription>Select criteria to generate exam reports</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Term *</Box>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger>
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name} {term.is_current && "(Current)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Class (Optional)</Box>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger>
                  <SelectValue placeholder="All classes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Classes</SelectItem>
                  {classes?.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Subject (Optional)</Box>
              <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                <SelectTrigger>
                  <SelectValue placeholder="All subjects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Subjects</SelectItem>
                  {courses?.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.code} - {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>

          {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button onClick={() => { void handleExportReport(); }} disabled={!selectedTerm} sx={{ width: { xs: '100%', md: 'auto' } }}>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Export PDF Report
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Statistics Preview */}
      {selectedTerm && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 20, width: 20 }} />
              Report Preview
            </CardTitle>
            <CardDescription>Summary statistics for selected criteria</CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} sx={{ height: 96 }} />
                ))}
              </Box>
            ) : !stats ? (
              <Alert>
                <ErrorIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                  No data available for the selected criteria. Please select a different term, class, or subject.
                </AlertDescription>
              </Alert>
            ) : (
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
                <Card>
                  <CardHeader sx={{ pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
                      Total Students
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalStudents}</Box>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader sx={{ pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
                      Average Score
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.averageScore}%</Box>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader sx={{ pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
                      Pass Rate
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.passRate}%</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {stats.passed} passed, {stats.failed} failed
                    </Box>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader sx={{ pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
                      Score Range
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '0.875rem' }}>
                      <Box>High: <Box component="span" sx={{ fontWeight: 700 }}>{stats.highestScore}%</Box></Box>
                      <Box>Low: <Box component="span" sx={{ fontWeight: 700 }}>{stats.lowestScore}%</Box></Box>
                    </Box>
                  </CardContent>
                </Card>
              </Box>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default ExamReports;
