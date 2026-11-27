/**
 * Teacher Assignment Submissions page (Feature 64 cutover, US-64.3 / US-64.4 / FR-007).
 * The grader list, mark entry (SAVE / RETURN / PUBLISH as versioned results), result
 * history, lateness facts with typed review and extension grants all go through the journey
 * routes via JourneyGraderWorkspace. The legacy grade / return dialogs are no longer used.
 * Errors are discriminated by response code (JourneyErrorNotice), never by HTTP status.
 */
import { useParams, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DownloadIcon from "@mui/icons-material/Download";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { PageHeader } from "@/components/shared/PageHeader";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useAssignmentSubmissionsData } from "@/hooks/useAssignmentSubmissions";
import { JourneyGraderWorkspace } from "@/components/teacher/JourneyGraderWorkspace";
import {
  JourneyEmptyState,
  JourneyErrorNotice,
  JourneyLoadingSkeleton,
  JourneyOfflineNotice,
} from "@/components/lms/assignment-journey/JourneyStateNotice";

export default function AssignmentSubmissions() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const { locale } = useTenantConfig();
  const data = useAssignmentSubmissionsData(assignmentId ?? "");

  const back = (
    <Button
      variant="text"
      startIcon={<ArrowBackIcon aria-hidden />}
      onClick={() => { void navigate("/teacher/assignments"); }}
      sx={{ alignSelf: "flex-start" }}
    >
      Back to Assignments
    </Button>
  );

  if (!online) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {back}
        <JourneyOfflineNotice />
      </Box>
    );
  }

  if (!data.assignmentId) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {back}
        <JourneyEmptyState message="Assignment not found" detail="Open submissions from your assignments list." />
      </Box>
    );
  }

  if (data.isLoading) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {back}
        <JourneyLoadingSkeleton label="Loading assignment" />
      </Box>
    );
  }

  if (data.error || !data.assignment) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {back}
        {data.error ? (
          <JourneyErrorNotice
            error={data.error}
            onRetry={() => void data.refetch()}
            fallbackTitle="Could not load the assignment"
            copy={{ notFound: "No assignment you can mark has this ID." }}
          />
        ) : (
          <JourneyEmptyState message="Assignment not found" />
        )}
      </Box>
    );
  }

  const subtitle = [data.assignment.course?.name, data.assignment.class?.name].filter(Boolean).join(" • ");

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {back}
      <PageHeader title={data.assignment.title} description={subtitle || undefined} />
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon aria-hidden />}
          onClick={data.downloadAllSubmissions}
          disabled={data.isDownloading}
        >
          Download All
        </Button>
      </Box>
      <JourneyGraderWorkspace assignmentId={data.assignmentId} timeZone={locale.timezone} />
    </Box>
  );
}
