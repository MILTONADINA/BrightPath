import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloudIcon from "@mui/icons-material/Cloud";
import DownloadIcon from "@mui/icons-material/Download";
import SaveIcon from "@mui/icons-material/Save";
import SendIcon from "@mui/icons-material/Send";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { GradeImportDialog } from "@/components/grades/GradeImportDialog";
import { GradeEntryForm } from "@/components/grades/GradeEntryForm";
import { GradeTable } from "@/components/grades/GradeTable";
import { GradeStats } from "@/components/grades/GradeStats";
import { useGradeEntry } from "@/hooks/useGradeEntry";
import { useQuery } from "@tanstack/react-query";
import { fetchEffectiveGradeScale } from "@/lib/api/grades";
import Box from "@mui/material/Box";

const GradeEntry = () => {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();

  // INV-CONTRACT-006: the sheet PERSISTS letter_grade, and the backend treats a
  // caller-supplied letter as authoritative, so the letter beside each mark has
  // to be the school's own band (GET /grading/scale/effective admits TEACHER).
  // Undefined here — no scale, or a failed read — means no letter is sent and
  // the server stamps one from the tenant's ranges.
  const { data: gradeBands } = useQuery({
    queryKey: ["effective-grade-scale"],
    queryFn: fetchEffectiveGradeScale,
    staleTime: 10 * 60 * 1000,
  });

  const {
    assessment,
    assessmentLoading,
    gradesLoading,
    enrollmentsLoading,
    enrollments,
    existingGrades,
    stats,
    grades,
    students,
    isOnline,
    pendingCount,
    importDialogOpen,
    setImportDialogOpen,
    bulkUpsertMutation,
    updateStatusMutation,
    handleScoreChange,
    handleRemarksChange,
    handleSaveGrades,
    handleImportSuccess,
    handleExport,
    isExporting,
  } = useGradeEntry(assessmentId, gradeBands);

  // Early return: missing assessment ID
  if (!assessmentId) {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
        }}
      >
        <Alert>
          <AlertDescription>
            Assessment ID is missing. Please navigate from a valid assessment.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  if (assessmentLoading || gradesLoading || enrollmentsLoading) {
    return (
      <DashboardLayout>
        <div>Loading...</div>
      </DashboardLayout>
    );
  }

  if (!assessment) {
    return (
      <DashboardLayout>
        <div>Assessment not found</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {/* Header */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                try {
                  navigate("/grades/manager");
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[GradeEntry] Navigation error:",
                        error
                      );
                    })
                    .catch(() => {});
                }
              }}
              aria-label="Go back to grades"
            >
              <ArrowBackIcon
                sx={{ height: 16, width: 16 }}
                aria-hidden="true"
              />
            </Button>
            <div>
              <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
                {assessment.name}
              </Box>
              <Box component="p" sx={{ color: "text.secondary" }}>
                {assessment.classes?.name || "Class"} -{" "}
                {assessment.courses?.name || "General"}
              </Box>
            </div>
          </Box>
          <Box sx={{ display: "flex", gap: 1 }}>
            {!isOnline && (
              <Badge
                variant="destructive"
                sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
              >
                <WifiOffIcon sx={{ height: 12, width: 12 }} />
                Offline
              </Badge>
            )}
            {pendingCount > 0 && isOnline && (
              <Badge
                variant="secondary"
                sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
              >
                <CloudIcon sx={{ height: 12, width: 12 }} />
                {pendingCount} pending
              </Badge>
            )}
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={!existingGrades || existingGrades.length === 0 || isExporting}
            >
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {isExporting ? "Exporting..." : "Export"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setImportDialogOpen(true)}
              disabled={!students.length}
            >
              <UploadFileIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Import
            </Button>
            <Button
              variant="outline"
              onClick={() => handleSaveGrades(false)}
              disabled={bulkUpsertMutation.isPending}
            >
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {bulkUpsertMutation.isPending ? "Saving..." : "Save Draft"}
            </Button>
            {assessment?.workflow_status === "draft" && (
              <Button
                onClick={() => handleSaveGrades(true)}
                disabled={
                  bulkUpsertMutation.isPending || updateStatusMutation.isPending
                }
              >
                <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                {updateStatusMutation.isPending
                  ? "Submitting..."
                  : "Submit for Verification"}
              </Button>
            )}
          </Box>
        </Box>

        {/* Workflow Status */}
        {assessment && (
          <GradeEntryForm
            assessment={assessment}
            assessmentId={assessmentId}
          />
        )}

        {/* Offline Warning */}
        {!isOnline && (
          <Alert>
            <WifiOffIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              You're currently offline. Your changes will be saved locally and
              synced automatically when you're back online.
            </AlertDescription>
          </Alert>
        )}

        {/* Assessment Info & Stats */}
        <GradeStats
          totalMarks={assessment.max_marks}
          passingMarks={assessment.passing_marks}
          average={stats?.average ?? 0}
          passed={Math.round(((stats?.passRate ?? 0) * (stats?.count || 1)))}
          failed={Math.round(((stats?.count || 0) - ((stats?.passRate ?? 0) * (stats?.count || 1))))}
        />

        {/* Grade Entry Table */}
        <GradeTable
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- justified: EnrollmentWithDetails[] vs Enrollment[] API drift
          enrollments={enrollments as any}
          grades={grades}
          totalMarks={assessment.max_marks || 100}
          passingMarks={assessment.passing_marks}
          onScoreChange={handleScoreChange}
          onRemarksChange={handleRemarksChange}
        />
      </Box>

      {/* Import Dialog */}
      <GradeImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        assessmentId={assessmentId!}
        totalMarks={assessment?.max_marks || 100}
        passingMarks={assessment?.passing_marks}
        students={students}
        onImportSuccess={handleImportSuccess}
      />
    </DashboardLayout>
  );
};

export default GradeEntry;
