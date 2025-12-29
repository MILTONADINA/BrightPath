import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, TrendingUp, TrendingDown, Download, Loader2, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface StudentGradesCardProps {
  studentId: string;
}

interface SubjectGrade {
  name: string;
  score: number;
  grade: string;
  trend: "up" | "down";
  total: number;
}

export function StudentGradesCard({ studentId }: StudentGradesCardProps) {
  // Fetch real grades data from Supabase
  const { data: subjects = [], isLoading, error } = useQuery({
    queryKey: ["student-grades-summary", studentId],
    queryFn: async () => {
      if (!studentId) return [];

      // Fetch latest grades for this student grouped by subject
      const { data: grades, error: fetchError } = await supabase
        .from("grades")
        .select(`
          percentage,
          marks_obtained,
          max_marks,
          letter_grade,
          subjects (
            name
          )
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false });

      if (fetchError) {
        console.error("Error fetching grades:", fetchError);
        throw fetchError;
      }

      // Group by subject and get latest grade for each
      const subjectMap = new Map<string, SubjectGrade>();
      
      for (const grade of grades || []) {
        const subjectName = (grade.subjects as { name: string } | null)?.name;
        if (!subjectName || subjectMap.has(subjectName)) continue;
        
        subjectMap.set(subjectName, {
          name: subjectName,
          score: Math.round(Number(grade.percentage) || 0),
          grade: grade.letter_grade || "N/A",
          trend: Number(grade.percentage) >= 70 ? "up" : "down",
          total: grade.max_marks || 100,
        });
      }

      return Array.from(subjectMap.values()).slice(0, 6);
    },
    enabled: !!studentId,
  });

  const overallAverage = subjects.length > 0
    ? subjects.reduce((sum, s) => sum + s.score, 0) / subjects.length
    : 0;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-8 w-8 mb-2" />
          <p>Unable to load grades</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Academic Performance
          </CardTitle>
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Report Card
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Overall Average</p>
            <Badge variant="default">{overallAverage.toFixed(1)}%</Badge>
          </div>
          <Progress value={overallAverage} className="h-2" />
        </div>

        {subjects.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">
            No grades recorded yet
          </p>
        ) : (
          <div className="space-y-3">
            {subjects.map((subject) => (
              <div key={subject.name} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium">{subject.name}</p>
                    {subject.trend === "up" ? (
                      <TrendingUp className="h-4 w-4 text-green-500" />
                    ) : (
                      <TrendingDown className="h-4 w-4 text-red-500" />
                    )}
                  </div>
                  <Progress value={(subject.score / subject.total) * 100} className="h-1.5" />
                </div>
                <div className="text-right ml-4">
                  <p className="text-lg font-bold">{subject.score}</p>
                  <Badge variant="outline" className="mt-1">
                    {subject.grade}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
