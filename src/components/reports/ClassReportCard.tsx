import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Download, Users, TrendingUp, Award } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { query } from "@/lib/supabase-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import * as XLSX from "xlsx";

export function ClassReportCard() {
  const { profile } = useAuth();
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");

  // Fetch class sections
  const classesQuery = useQuery({
    queryKey: ["class-sections", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const result = await query.from("class_sections")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name");
      
      if (result.error) throw result.error;
      return result.data || [];
    },
    enabled: !!profile?.school_id
  });
  const classes = classesQuery.data || [];

  // Fetch academic years
  const termsQuery = useQuery({
    queryKey: ["academic-years", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const result = await query.from("academic_years")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name", { ascending: false });
      
      if (result.error) throw result.error;
      return result.data || [];
    },
    enabled: !!profile?.school_id
  });
  const terms = termsQuery.data || [];

  // Fetch class performance data
  const performanceQuery = useQuery({
    queryKey: ["class-performance", selectedClass, selectedTerm],
    queryFn: async () => {
      if (!selectedClass || !selectedTerm) return null;

      // Get students enrolled in this class
      const enrollResult = await query.from("enrollments")
        .select("student_id, students(id, profile_id)")
        .eq("class_section_id", selectedClass)
        .eq("academic_year_id", selectedTerm);

      if (enrollResult.error) throw enrollResult.error;

      const studentIds = enrollResult.data?.map((e: unknown) => e.student_id) || [];
      
      // Get student profiles separately
      const profileResult = await query.from("profiles")
        .select("id, full_name")
        .in("id", enrollResult.data?.map((e: unknown) => e.students?.profile_id).filter(Boolean) || []);

      const profileMap = new Map(profileResult.data?.map((p: unknown) => [p.id, p.full_name]) || []);
      
      const gradesResult = await query.from("grades")
        .select("score, student_id, assessment_id")
        .in("student_id", studentIds);

      if (gradesResult.error) throw gradesResult.error;

      // Get assessment details separately
      const assessmentIds = [...new Set(gradesResult.data?.map((g: unknown) => g.assessment_id).filter(Boolean))] as string[];
      const assessResult = await query.from("assessments")
        .select("id, title, term_id")
        .in("id", assessmentIds)
        .eq("term_id", selectedTerm);

      const assessmentMap = new Map(assessResult.data?.map((a: unknown) => [a.id, a]) || []);

      // Enrich grades with assessment data
      const enrichedGrades = gradesResult.data?.map((g: unknown) => ({
        ...g,
        assessments: assessmentMap.get(g.assessment_id)
      })) || [];

      // Calculate statistics
      const totalStudents = enrollResult.data?.length || 0;
      const scores = enrichedGrades?.map((g: unknown) => g.score).filter((s: unknown) => s != null) || [];
      const avgScore = scores.length > 0 
        ? scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length 
        : 0;
      const passRate = scores.length > 0
        ? (scores.filter((s: number) => s >= 50).length / scores.length) * 100
        : 0;

      return {
        totalStudents,
        avgScore: avgScore.toFixed(1),
        passRate: passRate.toFixed(1),
        highestScore: Math.max(...scores, 0),
        lowestScore: Math.min(...scores, 100),
        grades: enrichedGrades,
        students: enrollResult.data || [],
        profileMap
      };
    },
    enabled: !!selectedClass && !!selectedTerm
  });
  const performanceData = performanceQuery.data;
  const isLoading = performanceQuery.isLoading;

  const handleExport = () => {
    if (!performanceData || !performanceData.grades) {
      toast.error("No data to export");
      return;
    }

    const exportData = performanceData.grades.map((grade: unknown) => {
      const enrollment = performanceData.students.find((s: unknown) => s.student_id === grade.student_id);
      const profileId = enrollment?.students?.profile_id;
      const studentName = performanceData.profileMap?.get(profileId) || 'N/A';
      
      return {
        Student: studentName,
        Assessment: grade.assessments?.title || 'N/A',
        Score: grade.score
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Class Performance");
    XLSX.writeFile(workbook, `class_performance_${Date.now()}.xlsx`);

    toast.success("Report exported successfully");
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Class Performance Report
          </CardTitle>
          <CardDescription>
            View aggregated performance data for entire classes
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="class">Class Section</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger id="class">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes?.map((cls: unknown) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="term">Academic Year / Term</Label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger id="term">
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {terms?.map((term: unknown) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedClass && selectedTerm && (
            <Button onClick={handleExport} disabled={isLoading || !performanceData}>
              <Download className="mr-2 h-4 w-4" />
              Export Report
            </Button>
          )}
        </CardContent>
      </Card>

      {performanceData && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Average Score</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{performanceData.avgScore}%</div>
              <p className="text-xs text-muted-foreground mt-1">
                Across {performanceData.totalStudents} students
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
                <Award className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{performanceData.passRate}%</div>
              <p className="text-xs text-muted-foreground mt-1">
                Students scoring 50% or above
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Score Range</CardTitle>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {performanceData.lowestScore} - {performanceData.highestScore}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Lowest to highest
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
