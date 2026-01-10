import { useAuth } from "@/contexts/AuthContext";
import ErrorIcon from "@mui/icons-material/Error";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useStudentIdByProfile } from "@/hooks/useStudents";
import { StudentTranscript } from "@/components/students/StudentTranscript";
import { useTranslation } from "react-i18next";

export default function Transcript() {
  const { t } = useTranslation('pages');
  const { profile } = useAuth();
  const { data: studentData, isLoading: studentLoading, error: studentError } = useStudentIdByProfile(profile?.id);

  if (studentLoading) {
    return <LoadingSpinner />;
  }

  if (studentError) {
    return (
      <DashboardLayout>
        <Alert variant="destructive">
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            {studentError?.message || "Failed to load transcript. Please try again."}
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
            <h1 className="text-5xl sm:text-3xl font-bold">Academic Transcript</h1>
            <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
              View your detailed academic history and performance
            </p>
          </div>
        </div>

        <StudentTranscript studentId={studentData.id} />
      </div>
    </DashboardLayout>
  );
}
