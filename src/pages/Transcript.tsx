import { useAuth } from "@/contexts/AuthContext";
import ErrorIcon from "@mui/icons-material/Error";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useStudentIdByProfile } from "@/hooks/useStudents";
import { StudentTranscript } from "@/components/students/StudentTranscript";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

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
          <ErrorIcon sx={{ height: 16, width: 16 }} />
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
            <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Academic Transcript</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
              View your detailed academic history and performance
            </Box>
          </div>
        </Box>

        <StudentTranscript studentId={studentData.id} />
      </Box>
    </DashboardLayout>
  );
}
