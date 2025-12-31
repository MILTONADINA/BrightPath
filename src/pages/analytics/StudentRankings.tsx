import { useState } from "react";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function StudentRankings() {
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");

  const { data: rankings, isLoading } = useQuery({
    queryKey: ["student-rankings", selectedClass, selectedSubject],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        const { toast } = await import("sonner");
        toast.error("Authentication required. Please log in.");
        return [];
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile?.tenant_id) {
        const { toast } = await import("sonner");
        toast.error("Unable to access rankings: School information not found.");
        return [];
      }

      // Build query for student rankings
      let enrollmentsQuery = supabase
        .from("student_enrollments")
        .select(`
          student_id,
          class_id,
          students!inner(
            id,
            admission_number,
            profiles!inner(
              id,
              full_name
            )
          ),
          classes!inner(
            id,
            name
          )
        `)
        .eq("students.tenant_id", profile.tenant_id);

      if (selectedClass !== "all") {
        enrollmentsQuery = enrollmentsQuery.eq("class_section_id", selectedClass);
      }

      const { data: enrollments, error: enrollmentsError } = await enrollmentsQuery;

      if (enrollmentsError) throw enrollmentsError;
      if (!enrollments || enrollments.length === 0) return [];

      const studentIds = enrollments.map(e => e.student_id).filter(Boolean) as string[];

      // Get grades for these students
      let gradesQuery = supabase
        .from("grades")
        .select(`
          student_id,
          score,
          assessments!inner(
            id,
            total_marks,
            term_id,
            courses!inner(
              id,
              name,
              code
            )
          )
        `)
        .in("student_id", studentIds);

      if (selectedSubject !== "all") {
        gradesQuery = gradesQuery.eq("assessments.courses.code", selectedSubject);
      }

      const { data: grades, error: gradesError } = await gradesQuery;

      if (gradesError) throw gradesError;

      // Calculate mean scores per student
      const studentScores = new Map<string, { total: number; count: number; possible: number }>();

      grades?.forEach(grade => {
        const studentId = grade.student_id;
        const score = Number(grade.score) || 0;
        const totalMarks = Number(grade.assessments?.total_marks) || 100;

        if (!studentScores.has(studentId)) {
          studentScores.set(studentId, { total: 0, count: 0, possible: 0 });
        }

        const studentData = studentScores.get(studentId)!;
        studentData.total += score;
        studentData.count += 1;
        studentData.possible += totalMarks;
      });

      // Build rankings array
      const rankingsData = enrollments
        .map(enrollment => {
          const studentId = enrollment.student_id;
          const scores = studentScores.get(studentId);

          if (!scores || scores.count === 0) {
            return null;
          }

          const meanScore = (scores.total / scores.possible) * 100;
          const meanScoreRounded = Math.round(meanScore * 10) / 10;

          // Calculate grade from mean score
          let grade = "F";
          if (meanScoreRounded >= 90) grade = "A";
          else if (meanScoreRounded >= 80) grade = "B+";
          else if (meanScoreRounded >= 70) grade = "B";
          else if (meanScoreRounded >= 60) grade = "C+";
          else if (meanScoreRounded >= 50) grade = "C";

          return {
            studentId,
            studentName: enrollment.students?.profiles?.full_name || "Unknown",
            admissionNumber: enrollment.students?.admission_number || "N/A",
            meanScore: meanScoreRounded,
            grade,
            classSection: enrollment.classes?.name || "Unknown",
          };
        })
        .filter(Boolean) as Array<{
          studentId: string;
          studentName: string;
          admissionNumber: string;
          meanScore: number;
          grade: string;
          classSection: string;
        }>;

      // Sort by mean score descending and add rank
      rankingsData.sort((a, b) => b.meanScore - a.meanScore);

      return rankingsData.map((student, index) => ({
        rank: index + 1,
        ...student,
      }));
    },
  });

  const { data: classes } = useQuery({
    queryKey: ["class-sections"],
    queryFn: async () => {
      // Use backend API for classes
      const response = await backendApi.get("/classes");
      const data = response.data;
      return data || [];
    },
  });

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <EmojiEventsIcon className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
    return <EmojiEventsIcon className="h-5 w-5 text-muted-foreground" />;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Student Rankings & Leaderboards</h1>
        <p className="text-muted-foreground">
          View top performing students across classes and subjects
        </p>
      </div>

      <div className="flex gap-4">
        <Select value={selectedClass} onValueChange={setSelectedClass}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Select class" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes?.map((cls) => (
              <SelectItem key={cls.id} value={cls.id}>
                {cls.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Select subject" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            <SelectItem value="math">Mathematics</SelectItem>
            <SelectItem value="science">Science</SelectItem>
            <SelectItem value="english">English</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-4">
        {rankings?.map((student) => (
          <Card
            key={student.rank}
            className={student.rank <= 3 ? "border-primary" : ""}
          >
            <CardContent className="flex items-center justify-between p-6">
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-muted">
                  {getRankIcon(student.rank)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{student.studentName}</h3>
                    <Badge variant="outline">{student.admissionNumber}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {student.classSection}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="text-2xl font-bold">{student.meanScore}</div>
                <Badge
                  variant={
                    student.grade.startsWith("A") ? "default" : "secondary"
                  }
                >
                  Grade: {student.grade}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ranking Statistics</CardTitle>
          <CardDescription>Performance insights and trends</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <p className="text-sm text-muted-foreground">Top Student</p>
              <p className="text-xl font-bold">{rankings?.[0]?.studentName}</p>
              <p className="text-sm">Mean Score: {rankings?.[0]?.meanScore}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Class Average</p>
              <p className="text-xl font-bold">84.5</p>
              <p className="text-sm">+2.3 from last term</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Grade Distribution</p>
              <p className="text-xl font-bold">68% A-B</p>
              <p className="text-sm">Strong performance</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
