import { useAuth } from "@/contexts/AuthContext";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudentStatsCard } from "./StudentStatsCard";
import { exportStudentReport } from "@/lib/exportUtils";
import { toast } from "sonner";

export function StudentGradesView() {
  const { profile } = useAuth();

  const { data: studentData, isLoading: studentLoading, error: studentError } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile?.id as string)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error('Student record not found. This account may not be linked to a student profile.');
      }
      return data;
    },
    enabled: !!profile?.id,
  });

  const { data: grades, isLoading: gradesLoading, error: gradesError } = useQuery({
    queryKey: ["student-grades", studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];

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
        .eq("student_id", studentData.id)
        .order("submitted_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!studentData?.id,
  });

  if (studentLoading || gradesLoading) {
    return <LoadingSpinner />;
  }

  if (studentError || gradesError) {
    return (
      <Alert variant="destructive">
        <ErrorIcon className="h-4 w-4" />
        <AlertDescription>
          {studentError?.message || gradesError?.message || "Failed to load grades. Please try again."}
        </AlertDescription>
      </Alert>
    );
  }

  if (!studentData) {
    return (
      <Alert variant="destructive">
        <ErrorIcon className="h-4 w-4" />
        <AlertDescription>Student profile not found</AlertDescription>
      </Alert>
    );
  }

  const releasedGrades = (grades || []).filter(g => g?.assessments?.status === "released");

  // Group grades by term
  const gradesByTerm = releasedGrades.reduce((acc, grade) => {
    const termName = grade?.assessments?.terms?.name || "Unknown Term";
    if (!acc[termName]) acc[termName] = [];
    acc[termName].push(grade);
    return acc;
  }, {} as Record<string, typeof releasedGrades>);

  const handleExport = () => {
    try {
      if (releasedGrades.length === 0) {
        toast.error("No grades to export");
        return;
      }
      const studentName = profile?.full_name || "Student";
      exportStudentReport(studentName, releasedGrades);
      toast.success("Report exported successfully");
    } catch (error) {
      toast.error("Failed to export report");
    }
  };

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-6">
      {/* Student Statistics */}
      <StudentStatsCard studentId={studentData.id} />

      {/* Grades by Term */}
      <Card>
        <CardHeader className="p-6 sm:p-5 md:p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-3 md:gap-2">
            <div className="flex-1 min-w-0">
              <CardTitle className="text-2xl sm:text-xl md:text-lg">Academic Results</CardTitle>
              <CardDescription className="text-lg sm:text-base md:text-sm mt-2 sm:mt-1">Your released assessment results organized by term</CardDescription>
            </div>
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={releasedGrades.length === 0}
              className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation"
            >
              <DownloadIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
              Export Report
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 sm:p-5 md:p-6">
          {releasedGrades.length === 0 ? (
            <div className="text-center py-12 sm:py-10 md:py-8 text-muted-foreground">
              <p className="text-xl sm:text-lg md:text-base">No grades released yet</p>
            </div>
          ) : (
            <Tabs defaultValue={Object.keys(gradesByTerm)[0]} className="space-y-5 sm:space-y-4">
              <TabsList className="w-full sm:w-auto flex-wrap gap-2 sm:gap-1 p-2 sm:p-1 h-auto">
                {Object.keys(gradesByTerm).map(term => (
                  <TabsTrigger key={term} value={term} className="text-lg sm:text-base md:text-sm min-h-[52px] sm:min-h-[44px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">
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
