/**
 * Teacher assignment-submissions page data (Feature 64 cutover).
 *
 * Marking, returning and publishing results moved to the journey result route
 * (POST /assignments/submissions/:attemptId/results, rendered by JourneyGraderWorkspace),
 * and the grader list moved to the scoped journey attempt list. The legacy
 * POST .../grade and PATCH .../return paths are no longer called from here, so this hook
 * only reads the assignment header and offers the existing bulk download (a read).
 */
import { useAssignment, useBulkDownloadSubmissions } from "@/hooks/useAssignments";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useAssignmentSubmissionsData(assignmentId: string) {
  const id = assignmentId.trim();
  const validId = UUID.test(id);
  const { data: assignment, isLoading, error, refetch } = useAssignment(validId ? id : "");
  const bulkDownload = useBulkDownloadSubmissions();

  const downloadAllSubmissions = () => {
    if (!validId) return;
    bulkDownload.mutate(id);
  };

  return {
    /** The assignment id when it is a complete UUID, else '' (the grader list stays idle). */
    assignmentId: validId ? id : "",
    assignment,
    isLoading: validId && isLoading,
    error,
    refetch,
    downloadAllSubmissions,
    isDownloading: bulkDownload.isPending,
  };
}
