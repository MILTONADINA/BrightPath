import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Download, Award, TrendingUp, Loader2, AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface StudentTranscriptProps {
  _studentId: string;
}

interface SubjectGrade {
  name: string;
  score: number;
  grade: string;
  points: number;
  position: number;
}

interface AcademicRecord {
  year: string;
  term: string;
  subjects: SubjectGrade[];
  meanGrade: string;
  meanPoints: number;
  position: number;
  outOf: number;
}

export function StudentTranscript({ _studentId: studentId }: StudentTranscriptProps) {
  // Fetch real student data from Supabase
  const { data, isLoading, error } = useQuery({
    queryKey: ["student-transcript", studentId],
    queryFn: async () => {
      if (!studentId) return null;

      // Fetch student info
      const { data: student, error: studentError } = await supabase
        .from("students")
        .select(`
          first_name,
          last_name,
          admission_number,
          classes (
            name
          )
        `)
        .eq("id", studentId)
        .single();

      if (studentError) throw studentError;

      // Fetch grades with terms
      const { data: grades, error: gradesError } = await supabase
        .from("grades")
        .select(`
          percentage,
          letter_grade,
          marks_obtained,
          max_marks,
          subjects (
            name
          ),
          terms (
            name
          )
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (gradesError) throw gradesError;

      // Build student info
      const studentInfo = {
        name: student ? `${student.first_name} ${student.last_name}` : "Student",
        admissionNumber: student?.admission_number || "N/A",
        class: (student?.classes as { name: string } | null)?.name || "N/A",
        stream: "General",
      };

      // Group grades by term
      const termMap = new Map<string, SubjectGrade[]>();
      for (const grade of grades || []) {
        const termName = (grade.terms as { name: string } | null)?.name || "Current Term";
        const subjectName = (grade.subjects as { name: string } | null)?.name || "Subject";
        
        if (!termMap.has(termName)) {
          termMap.set(termName, []);
        }
        
        termMap.get(termName)!.push({
          name: subjectName,
          score: Math.round(Number(grade.percentage) || 0),
          grade: grade.letter_grade || "N/A",
          points: Math.round((Number(grade.percentage) || 0) / 8.33),
          position: 1, // Would need ranking query
        });
      }

      // Build academic history
      const academicHistory: AcademicRecord[] = [];
      for (const [term, subjects] of termMap) {
        const avgScore = subjects.reduce((s, g) => s + g.score, 0) / subjects.length;
        const meanPoints = Math.round(avgScore / 8.33 * 10) / 10;
        academicHistory.push({
          year: new Date().getFullYear().toString(),
          term,
          subjects,
          meanGrade: avgScore >= 80 ? "A" : avgScore >= 70 ? "B+" : avgScore >= 60 ? "B" : "C+",
          meanPoints,
          position: 1, // Would need ranking
          outOf: 120,
        });
      }

      return { studentInfo, academicHistory };
    },
    enabled: !!studentId,
  });

  const studentInfo = data?.studentInfo || { name: "Loading...", admissionNumber: "", class: "", stream: "" };
  const academicHistory = data?.academicHistory || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{studentInfo.name}</h2>
          <p className="text-muted-foreground">
            {studentInfo.admissionNumber} • {studentInfo.class} • {studentInfo.stream}
          </p>
        </div>
        <Button>
          <Download className="h-4 w-4 mr-2" />
          Download Transcript
        </Button>
      </div>

      {/* Performance Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Current GPA</p>
                <p className="text-2xl font-bold mt-1">3.6</p>
                <p className="text-xs text-muted-foreground">Out of 4.0</p>
              </div>
              <TrendingUp className="h-8 w-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Class Rank</p>
                <p className="text-2xl font-bold mt-1">4/120</p>
                <p className="text-xs text-muted-foreground">Top 3%</p>
              </div>
              <Award className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Mean Grade</p>
                <p className="text-2xl font-bold mt-1">A-</p>
                <p className="text-xs text-muted-foreground">10.8 points</p>
              </div>
              <Award className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Academic History */}
      {academicHistory.map((record, index) => (
        <Card key={index}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>
                  {record.year} - {record.term}
                </CardTitle>
                <CardDescription>
                  Mean Grade: {record.meanGrade} ({record.meanPoints} points) • Position:{" "}
                  {record.position}/{record.outOf}
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-lg px-4 py-2">
                {record.meanGrade}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Points</TableHead>
                  <TableHead>Position</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {record.subjects.map((subject, subIndex) => (
                  <TableRow key={subIndex}>
                    <TableCell className="font-medium">{subject.name}</TableCell>
                    <TableCell>{subject.score}%</TableCell>
                    <TableCell>
                      <Badge variant="outline">{subject.grade}</Badge>
                    </TableCell>
                    <TableCell>{subject.points}</TableCell>
                    <TableCell>
                      {subject.position}/{record.outOf}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-bold bg-muted">
                  <TableCell>Mean Performance</TableCell>
                  <TableCell>
                    {(
                      record.subjects.reduce((sum, s) => sum + s.score, 0) /
                      record.subjects.length
                    ).toFixed(1)}
                    %
                  </TableCell>
                  <TableCell>
                    <Badge>{record.meanGrade}</Badge>
                  </TableCell>
                  <TableCell>{record.meanPoints}</TableCell>
                  <TableCell>
                    {record.position}/{record.outOf}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle>Academic Achievements</CardTitle>
          <CardDescription>Notable achievements and awards</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              {
                title: "Top Performer in Sciences",
                description: "Term 1 2024 - Scored highest in Chemistry",
                date: "March 2024",
              },
              {
                title: "Academic Excellence Award",
                description: "Consistent performance in top 5 for 3 consecutive terms",
                date: "December 2023",
              },
              {
                title: "Mathematics Competition Winner",
                description: "1st Place in Inter-School Mathematics Competition",
                date: "October 2023",
              },
            ].map((achievement, index) => (
              <div key={index} className="flex items-start gap-3 p-3 border rounded-lg">
                <Award className="h-5 w-5 text-warning mt-1" />
                <div className="flex-1">
                  <p className="font-medium">{achievement.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {achievement.description}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">{achievement.date}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
