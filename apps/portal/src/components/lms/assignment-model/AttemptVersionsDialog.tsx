/**
 * Feature 65 / US-65.4 / FR-007: audit-only read of the retained versions of one attempt.
 * Prior content and its provenance stay retrievable and are never edited here. The read
 * needs the audit capability; a caller without it sees the neutral denied state, which is
 * identical for a missing attempt. Keyset-paged, 25 per page (server maximum 100).
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import { asLmsModelError, useLmsAttemptVersions } from "@/hooks/useLmsAssignmentModel";
import type { LmsAttemptVersion } from "@/lib/api/lmsAssignmentModel";
import { AttemptStateText } from "./AttemptReceiptView";
import { LmsErrorAlert, LmsSkeletonRows } from "./LmsModelStates";
import { TOUCH_TARGET_SX } from "./LmsModelStates.helpers";

interface Props {
  open: boolean;
  assignmentId: string;
  attemptId: string;
  onClose: () => void;
}

function VersionContent({ version }: { version: LmsAttemptVersion }) {
  if (version.text_content !== null) {
    return (
      <Typography variant="body2" component="pre" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", m: 0, fontFamily: "inherit" }}>
        {version.text_content}
      </Typography>
    );
  }
  if (version.link_url !== null) {
    // Shown as text only: the portal never fetches or links submitted URLs from an audit view.
    return <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>Link: {version.link_url}</Typography>;
  }
  if (version.file_id !== null) return <Typography variant="body2">File reference: {version.file_id}</Typography>;
  return <Typography variant="body2" color="text.secondary">No content in this version.</Typography>;
}

export function AttemptVersionsDialog({ open, assignmentId, attemptId, onClose }: Props) {
  const query = useLmsAttemptVersions(assignmentId, attemptId, open);
  const error = asLmsModelError(query.error);
  const versions = query.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" aria-labelledby="lms-versions-title">
      <DialogTitle id="lms-versions-title">Attempt versions (audit)</DialogTitle>
      <DialogContent dividers>
        {query.isLoading && <LmsSkeletonRows label="Loading attempt versions" />}
        {error && <LmsErrorAlert error={error} />}
        {!query.isLoading && !error && versions.length === 0 && (
          <Typography color="text.secondary">No versions recorded.</Typography>
        )}
        <Box component="ol" sx={{ m: 0, pl: 3, display: "flex", flexDirection: "column", gap: 2 }}>
          {versions.map((v) => (
            <Box component="li" key={v.id}>
              <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                <Typography variant="subtitle2">Version {v.version_no}</Typography>
                <AttemptStateText state={v.state} />
                <Typography variant="caption" color="text.secondary">
                  Recorded {v.created_at}
                </Typography>
              </Box>
              {v.reason && <Typography variant="body2">Reason: {v.reason}</Typography>}
              <VersionContent version={v} />
            </Box>
          ))}
        </Box>
        {query.hasNextPage && (
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage} sx={{ ...TOUCH_TARGET_SX, mt: 2 }}>
            {query.isFetchingNextPage ? "Loading..." : "Load older versions"}
          </Button>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={TOUCH_TARGET_SX}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
