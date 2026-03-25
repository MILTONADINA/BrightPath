import { useAuth } from "@/contexts/AuthContext";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentByProfileId, fetchStudentGradeResults } from "@/lib/api/grades";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudentStatsCard } from "./StudentStatsCard";
import { exportStudentReport } from "@/lib/exportUtils";
import { toast } from "sonner";
import { Box } from "@mui/material";

export function StudentGradesView() {
  const { profile } = useAuth();

  const { data: studentData, isLoading: studentLoading, error: studentError } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      const data = await fetchStudentByProfileId(profile?.id as string);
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
      return fetchStudentGradeResults(studentData.id);
    },
    enabled: !!studentData?.id,
  });

  if (studentLoading || gradesLoading) {
    return <LoadingSpinner />;
  }

  if (studentError || gradesError) {
    return (
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          {studentError?.message || gradesError?.message || "Failed to load grades. Please try again."}
        </AlertDescription>
      </Alert>
    );
  }

  if (!studentData) {
    return (
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: 16, width: 16 }} />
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
    } catch (_error) {
      toast.error("Failed to export report");
    }
  };

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      {/* Student Statistics */}
      <StudentStatsCard studentId={studentData.id} />

      {/* Grades by Term */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { md: 1 } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Academic Results</CardTitle>
              <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { sm: 0.5 } }}>Your released assessment results organized by term</CardDescription>
            </Box>
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={releasedGrades.length === 0}
sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}
            >
              <DownloadIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
              Export Report
            </Button>
          </Box>
        </CardHeader>
        <CardContent sx={{ p: { md: 3 } }}>
          {releasedGrades.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: { md: 4 }, color: 'text.secondary' }}>
              <Box component="p" sx={{ fontSize: { md: '1rem' } }}>No grades released yet</Box>
            </Box>
          ) : (
            <Tabs defaultValue={Object.keys(gradesByTerm)[0]} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
              <TabsList sx={{ width: { sm: 'auto' }, flexWrap: 'wrap', gap: { sm: 0.5 }, p: { sm: 0.5 }, height: 'auto' }}>
                {Object.keys(gradesByTerm).map(term => (
                  <TabsTrigger key={term} value={term} sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: { xs: 1, sm: 'initial' } }}>
                    {term}
                  </TabsTrigger>
                ))}
              </TabsList>

              {Object.entries(gradesByTerm).map(([term, termGrades]) => (
                <TabsContent key={term} value={term} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {termGrades.map((gradeRecord) => (
                    <Box
                      key={gradeRecord.id}
                      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
                    >
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                          <Box component="h3" sx={{ fontWeight: 600 }}>
                            {gradeRecord.assessments?.courses?.name}
                          </Box>
                          <Badge variant="outline">
                            {gradeRecord.assessments?.assessment_type}
                          </Badge>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {gradeRecord.assessments?.name}
                        </Box>
                        {gradeRecord.remarks && (
                          <Box component="p" sx={{ fontSize: '0.875rem', fontStyle: 'italic', mt: 0.5 }}>{gradeRecord.remarks}</Box>
                        )}
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{gradeRecord.grade}</Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {gradeRecord.score}/{gradeRecord.assessments?.total_marks}
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </TabsContent>
              ))}
            </Tabs>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
