import { useState } from "react";
import BarChartIcon from "@mui/icons-material/BarChart";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const ExamReports = () => {
  const { profile } = useAuth();
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");

  // Get terms
  const { data: terms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await supabase
        .from("terms")
        .select("id, name, is_current")
        .eq("tenant_id", profile.tenant_id)
        .order("start_date", { ascending: false });
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Auto-select current term
  if (terms && terms.length > 0 && !selectedTerm) {
    const current = terms.find(t => t.is_current);
    setSelectedTerm(current?.id || terms[0].id);
  }

  // Get classes
  const { data: classes } = useQuery({
    queryKey: ["class-sections", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await supabase
        .from("class_sections")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .order("name");
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get courses/subjects
  const { data: courses } = useQuery({
    queryKey: ["courses", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data } = await supabase
        .from("courses")
        .select("id, code, name")
        .eq("tenant_id", profile.tenant_id)
        .order("code");
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get report statistics
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["exam-report-stats", selectedTerm, selectedClass, selectedSubject, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedTerm || !profile?.tenant_id) return null;

      // Build assessment query
      let assessmentQuery = supabase
        .from("assessments")
        .select("id")
        .eq("term_id", selectedTerm)
        .eq("tenant_id", profile.tenant_id);

      if (selectedClass) {
        assessmentQuery = assessmentQuery.eq("class_section_id", selectedClass);
      }
      if (selectedSubject) {
        assessmentQuery = assessmentQuery.eq("course_id", selectedSubject);
      }

      const { data: assessments } = await assessmentQuery;
      if (!assessments || assessments.length === 0) return null;

      const assessmentIds = assessments.map(a => a.id);

      // Get grades for these assessments
      const { data: grades } = await supabase
        .from("grades")
        .select("marks_obtained, assessments!inner(max_marks)")
        .in("assessment_id", assessmentIds)
        .eq("tenant_id", profile.tenant_id);

      if (!grades || grades.length === 0) return null;

      // Calculate statistics
      const scores = grades.map(g => {
        const score = Number(g.marks_obtained || 0);
        const total = Number(g.assessments?.max_marks || 100);
        return total > 0 ? (score / total) * 100 : 0;
      });

      const average = scores.reduce((sum, s) => sum + s, 0) / scores.length;
      const highest = Math.max(...scores);
      const lowest = Math.min(...scores);
      const passed = scores.filter(s => s >= 50).length;
      const failed = scores.length - passed;

      return {
        totalStudents: scores.length,
        averageScore: Math.round(average * 10) / 10,
        highestScore: Math.round(highest * 10) / 10,
        lowestScore: Math.round(lowest * 10) / 10,
        passRate: Math.round((passed / scores.length) * 100),
        passed,
        failed,
      };
    },
    enabled: !!selectedTerm && !!profile?.tenant_id,
  });

  const handleExportReport = async () => {
    if (!selectedTerm) {
      toast.error("Please select a term");
      return;
    }

    try {
      toast.info("Generating report...");

      // Call Edge Function to generate PDF report
      const { data, error } = await supabase.functions.invoke("generate-pdf-report", {
        body: {
          term_id: selectedTerm,
          class_id: selectedClass || null,
          course_id: selectedSubject || null,
        },
      });

      if (error) throw error;

      if (data?.url) {
        // Open PDF in new tab
        window.open(data.url, "_blank");
        toast.success("Report generated successfully");
      } else {
        toast.success("Report generation initiated");
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error";
      toast.error(`Report generation failed: ${message}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Exam Reports</h1>
        <p className="text-muted-foreground">
          Generate comprehensive exam analysis and export options
        </p>
      </div>

      {/* Report Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChartIcon className="h-5 w-5" />
            Report Generator
          </CardTitle>
          <CardDescription>Select criteria to generate exam reports</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <label className="text-sm font-medium">Term *</label>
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
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Class (Optional)</label>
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
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Subject (Optional)</label>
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
            </div>
          </div>

          <Button onClick={handleExportReport} disabled={!selectedTerm} className="w-full md:w-auto">
            <DownloadIcon className="mr-2 h-4 w-4" />
            Export PDF Report
          </Button>
        </CardContent>
      </Card>

      {/* Statistics Preview */}
      {selectedTerm && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DescriptionIcon className="h-5 w-5" />
              Report Preview
            </CardTitle>
            <CardDescription>Summary statistics for selected criteria</CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="grid gap-4 md:grid-cols-4">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-24" />
                ))}
              </div>
            ) : !stats ? (
              <Alert>
                <ErrorIcon className="h-4 w-4" />
                <AlertDescription>
                  No data available for the selected criteria. Please select a different term, class, or subject.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Students
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.totalStudents}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Average Score
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.averageScore}%</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Pass Rate
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.passRate}%</div>
                    <p className="text-xs text-muted-foreground">
                      {stats.passed} passed, {stats.failed} failed
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Score Range
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm">
                      <div>High: <span className="font-bold">{stats.highestScore}%</span></div>
                      <div>Low: <span className="font-bold">{stats.lowestScore}%</span></div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ExamReports;
