import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { query } from "@/lib/supabase-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";

interface ClassSection {
  id: string;
  name: string;
}

interface AcademicYear {
  id: string;
  name: string;
}

interface EnrollmentRow {
  student_id: string;
  students: { id: string; profile_id: string } | null;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

interface GradeRow {
  score: number;
  student_id: string;
  assessment_id: string;
}

interface AssessmentRow {
  id: string;
  name: string;
  term_id: string;
}

export function ClassReportCard() {
  const { profile } = useAuth();
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");

  // Fetch class sections
  const classesQuery = useQuery<ClassSection[]>({
    queryKey: ["class-sections", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const result = await query
        .from("class_sections")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name");

      if (result.error) throw result.error;
      return (result.data || []) as ClassSection[];
    },
    enabled: !!profile?.school_id,
  });
  const classes = classesQuery.data || [];

  // Fetch academic years
  const termsQuery = useQuery<AcademicYear[]>({
    queryKey: ["academic-years", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const result = await query
        .from("academic_years")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name", { ascending: false });

      if (result.error) throw result.error;
      return (result.data || []) as AcademicYear[];
    },
    enabled: !!profile?.school_id,
  });
  const terms = termsQuery.data || [];

  // Fetch class performance data
  const performanceQuery = useQuery({
    queryKey: ["class-performance", selectedClass, selectedTerm],
    queryFn: async () => {
      if (!selectedClass || !selectedTerm) return null;

      // Get students enrolled in this class
      const enrollResult = await query
        .from("student_enrollments")
        .select("student_id, students(id, profile_id)")
        .eq("class_section_id", selectedClass)
        .eq("academic_year_id", selectedTerm);

      if (enrollResult.error) throw enrollResult.error;

      const enrollments = (enrollResult.data || []) as EnrollmentRow[];
      const studentIds = enrollments.map((e) => e.student_id);

      // Get student profiles separately
      const profileResult = await query
        .from("profiles")
        .select("id, full_name")
        .in(
          "id",
          enrollments
            .map((e) => e.students?.profile_id)
            .filter(Boolean) as string[]
        );

      const profiles = (profileResult.data || []) as ProfileRow[];
      const profileMap = new Map(profiles.map((p) => [p.id, p.full_name]));

      const gradesResult = await query
        .from("grades")
        .select("score, student_id, assessment_id")
        .in("student_id", studentIds);

      if (gradesResult.error) throw gradesResult.error;

      const grades = (gradesResult.data || []) as GradeRow[];

      // Get assessment details separately
      const assessmentIds = [
        ...new Set(grades.map((g) => g.assessment_id).filter(Boolean)),
      ];
      const assessResult = await query
        .from("assessments")
        .select("id, name, term_id")
        .in("id", assessmentIds)
        .eq("term_id", selectedTerm);

      const assessments = (assessResult.data || []) as AssessmentRow[];
      const assessmentMap = new Map(assessments.map((a) => [a.id, a]));

      // Enrich grades with assessment data
      const enrichedGrades = grades.map((g) => ({
        ...g,
        assessments: assessmentMap.get(g.assessment_id),
      }));

      // Calculate statistics
      const totalStudents = enrollments.length;
      const scores = enrichedGrades
        .map((g) => g.score)
        .filter((s) => s != null);
      const avgScore =
        scores.length > 0
          ? scores.reduce((sum: number, score: number) => sum + score, 0) /
            scores.length
          : 0;
      const passRate =
        scores.length > 0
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
        profileMap,
      };
    },
    enabled: !!selectedClass && !!selectedTerm,
  });
  const performanceData = performanceQuery.data;
  const isLoading = performanceQuery.isLoading;

  const handleExport = async () => {
    if (!performanceData || !performanceData.grades) {
      toast.error("No data to export");
      return;
    }

    type EnrichedGrade = {
      score: number;
      student_id: string;
      assessment_id: string;
      assessments?: { title: string };
    };
    type EnrollmentRowType = {
      student_id: string;
      students: { profile_id: string } | null;
    };

    const exportData = (performanceData.grades as EnrichedGrade[]).map(
      (grade) => {
        const enrollment = (
          performanceData.students as EnrollmentRowType[]
        ).find((s) => s.student_id === grade.student_id);
        const profileId = enrollment?.students?.profile_id;
        const studentName =
          (performanceData.profileMap as Map<string, string>)?.get(
            profileId || ""
          ) || "N/A";

        return {
          Student: studentName,
          Assessment:
            (grade.assessments as { name?: string } | undefined)?.name || "N/A",
          Score: grade.score,
        };
      }
    );

    try {
      await exportToExcel(
        exportData,
        `class_performance_${Date.now()}`,
        "Class Performance"
      );
      toast.success("Report exported successfully");
    } catch (error) {
      toast.error("Failed to export report");
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PeopleIcon className="h-5 w-5" />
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
                  {classes?.map((cls) => (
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
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedClass && selectedTerm && (
            <Button
              onClick={handleExport}
              disabled={isLoading || !performanceData}
            >
              <DownloadIcon className="mr-2 h-4 w-4" />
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
                <CardTitle className="text-sm font-medium">
                  Average Score
                </CardTitle>
                <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {performanceData.avgScore}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Across {performanceData.totalStudents} students
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Pass Rate</CardTitle>
                <EmojiEventsIcon className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {performanceData.passRate}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Students scoring 50% or above
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  Score Range
                </CardTitle>
                <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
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
