import { useAuth } from "@/contexts/AuthContext";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentByProfileId, fetchStudentGradeResults } from "@/lib/api/grades";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { StudentStatsCard } from "@/components/grades/StudentStatsCard";
import { DashboardLayout } from "@/components/DashboardLayout";
import Box from "@mui/material/Box";

export default function StudentGrades() {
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
      <DashboardLayout>
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            {studentError?.message || gradesError?.message || "Failed to load grades. Please try again."}
          </AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  if (!studentData) {
    return (
      <DashboardLayout>
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>Student profile not found</AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } ,  display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>My Grades</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>View your academic performance and statistics</Box>
          </div>
        </Box>

        {/* Student Statistics */}
        <StudentStatsCard studentId={studentData.id} />
      </Box>
    </DashboardLayout>
  );
}
