import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Trophy, TrendingUp, BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function StudentGradesView() {
  const { profile } = useAuth();

  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile?.id)
        .maybeSingle();
      
      if (error) throw error;
      if (!data) {
        throw new Error('Student record not found. This account may not be linked to a student profile.');
      }
      return data;
    },
    enabled: !!profile?.id,
  });

  const { data: grades, isLoading: gradesLoading } = useQuery({
    queryKey: ["student-grades", studentData?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("grades")
        .select(`
          id,
          score,
          grade,
          remarks,
          submitted_at,
          assessments (
            id,
            name,
            assessment_type,
            total_marks,
            date,
            status,
            courses (
              name,
              code
            ),
            terms (
              name
            )
          )
        `)
        .eq("student_id", studentData?.id)
        .order("submitted_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!studentData?.id,
  });

  if (studentLoading || gradesLoading) {
    return <LoadingSpinner />;
  }

  if (!studentData) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>Student profile not found</AlertDescription>
      </Alert>
    );
  }

  const releasedGrades = grades?.filter(g => g.assessments?.status === "released") || [];
  const averageScore = releasedGrades.length > 0
    ? (releasedGrades.reduce((sum, g) => sum + Number(g.score), 0) / releasedGrades.length).toFixed(1)
    : "N/A";

  // Group grades by term
  const gradesByTerm = releasedGrades.reduce((acc, grade) => {
    const termName = grade.assessments?.terms?.name || "Unknown Term";
    if (!acc[termName]) acc[termName] = [];
    acc[termName].push(grade);
    return acc;
  }, {} as Record<string, typeof releasedGrades>);

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Assessments</CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{releasedGrades.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Score</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{averageScore}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Latest Grade</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {releasedGrades[0]?.grade || "N/A"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grades by Term */}
      <Card>
        <CardHeader>
          <CardTitle>Academic Results</CardTitle>
          <CardDescription>Your released assessment results organized by term</CardDescription>
        </CardHeader>
        <CardContent>
          {releasedGrades.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No grades released yet
            </div>
          ) : (
            <Tabs defaultValue={Object.keys(gradesByTerm)[0]} className="space-y-4">
              <TabsList>
                {Object.keys(gradesByTerm).map(term => (
                  <TabsTrigger key={term} value={term}>
                    {term}
                  </TabsTrigger>
                ))}
              </TabsList>

              {Object.entries(gradesByTerm).map(([term, termGrades]) => (
                <TabsContent key={term} value={term} className="space-y-4">
                  {termGrades.map((gradeRecord) => (
                    <div
                      key={gradeRecord.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">
                            {gradeRecord.assessments?.courses?.name}
                          </h3>
                          <Badge variant="outline">
                            {gradeRecord.assessments?.assessment_type}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {gradeRecord.assessments?.name}
                        </p>
                        {gradeRecord.remarks && (
                          <p className="text-sm italic mt-1">{gradeRecord.remarks}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold">{gradeRecord.grade}</div>
                        <div className="text-sm text-muted-foreground">
                          {gradeRecord.score}/{gradeRecord.assessments?.total_marks}
                        </div>
                      </div>
                    </div>
                  ))}
                </TabsContent>
              ))}
            </Tabs>
          )}
        </CardContent>
      </Card>
    </div>
  );
}