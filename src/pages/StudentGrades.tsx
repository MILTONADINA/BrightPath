import { useAuth } from "@/contexts/AuthContext";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentByProfileId, fetchStudentGradeResults } from "@/lib/api/grades";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { StudentStatsCard } from "@/components/grades/StudentStatsCard";
import { DashboardLayout } from "@/components/DashboardLayout";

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
          <ErrorIcon className="h-4 w-4" />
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
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>Student profile not found</AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-8 sm:space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-5xl sm:text-3xl font-bold">My Grades</h1>
            <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">View your academic performance and statistics</p>
          </div>
        </div>

        {/* Student Statistics */}
        <StudentStatsCard studentId={studentData.id} />
      </div>
    </DashboardLayout>
  );
}
