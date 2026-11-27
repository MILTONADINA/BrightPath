import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import type { RecognitionAward } from "@/lib/api/recognition";

interface RecognitionHistoryProps {
  /** Versions newest first; empty closes the dialog. */
  versions: readonly RecognitionAward[];
  onClose: () => void;
}

/**
 * Correction history of one award (FR-010, US-63.3): every retained version,
 * newest first, each labelled in text. A correction never erases the prior
 * version. Only versions the server returned are listed; nothing is inferred.
 */
export function RecognitionHistory({ versions, onClose }: RecognitionHistoryProps) {
  const open = versions.length > 0;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="recognition-history-title"
      fullWidth
      maxWidth="xs"
      transitionDuration={{ appear: 0, enter: 0, exit: 0 }}
    >
      <DialogTitle id="recognition-history-title">Correction history</DialogTitle>
      <DialogContent>
        <Box component="ol" aria-label="Award versions" sx={{ m: 0, pl: 2.5, display: "flex", flexDirection: "column", gap: 1 }}>
          {versions.map((version, index) => (
            <Box component="li" key={version.awardId}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Version {version.versionNo}
                {index === 0 ? " (current)" : " (earlier, kept for the record)"}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {version.altText?.trim() || "No text alternative provided"}
                {version.supersedesId ? " - corrects an earlier version" : " - original award"}
              </Typography>
            </Box>
          ))}
        </Box>
        {versions.length > 0 && versions[versions.length - 1].supersedesId ? (
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
            Earlier versions not shown on this page are kept on the server.
          </Typography>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
