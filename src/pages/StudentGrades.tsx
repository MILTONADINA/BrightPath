import { useAuth } from "@/contexts/AuthContext";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { StudentStatsCard } from "@/components/grades/StudentStatsCard";
import { DashboardLayout } from "@/components/DashboardLayout";

export default function StudentGrades() {
  const { profile } = useAuth();

  const { data: studentData, isLoading: studentLoading, error: studentError } = useQuery({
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
