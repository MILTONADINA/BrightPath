/**
 * Media, transcript and print states for ONE selected course material
 * (feature 69: US-69.4, FR-004, FR-008), mounted from the staff-facing
 * /curriculum/materials page.
 *
 * - The caller passes the server id of the single material the user selected;
 *   with no id nothing renders and no request is made. The page renders this
 *   section once, never per row, so opening the page spends no
 *   representations or claims read on a metered connection.
 * - Representation choice stays on the server from measured compatibility;
 *   the portal only reports confident decoders (media-probe.ts), so HEVC is
 *   never assumed and streaming is never mandatory.
 * - No player is rendered and nothing auto-plays: there is never a blank
 *   player. "Continue with video" and "Download" are not wired, because no
 *   approved playback or download transfer exists for the portal in this
 *   release; the server's `download_offered` flag (licensing, privacy, expiry
 *   and storage authority) is therefore never turned into a control here.
 * - "Read the transcript" is always present. The representations response
 *   carries only a text alternative REFERENCE and no backend route serves the
 *   text for a reference, so the control stays disabled with an explanation
 *   instead of inventing a route (open question recorded for feature 69).
 * - Printing renders only when the backend reports the `lms.material.print`
 *   claim enabled (PrintAction gates itself); every refusal shows one neutral
 *   text, so a denial never reveals whether the material exists.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { LMS_OFFLINE_COPY } from '../lms-offline-copy';
import { MaterialRepresentations } from '../MaterialRepresentations';
import { PrintAction } from '../PrintAction';
import { lmsTouchTarget } from '../LmsOfflineStates.helpers';
import type { CanPlay } from '../media-probe';

export interface MaterialOfflineSectionProps {
  /** Server id of the one selected course material; null closes the section. */
  materialId: string | null;
  /** Display title of the selected material (for the dialog heading). */
  materialTitle?: string | null;
  /** Clears the selection. */
  onClose: () => void;
  /** Test seam for the decoder probe. */
  canPlay?: CanPlay | null;
}

function present(id: string | null | undefined): id is string {
  return typeof id === 'string' && id.trim().length > 0;
}

export function MaterialOfflineSection({
  materialId,
  materialTitle,
  onClose,
  canPlay,
}: MaterialOfflineSectionProps) {
  if (!present(materialId)) return null;
  const titleId = `lms-material-options-${materialId}-title`;
  const title = materialTitle?.trim()
    ? LMS_OFFLINE_COPY.materialOptionsFor(materialTitle.trim())
    : LMS_OFFLINE_COPY.materialOptions;

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
      data-testid="material-offline-section"
    >
      <DialogTitle id={titleId} sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, pt: 1 }}>
          <MaterialRepresentations
            materialId={materialId}
            transcriptPendingText={LMS_OFFLINE_COPY.transcriptNotServed}
            {...(canPlay === undefined ? {} : { canPlay })}
          />
          <PrintAction materialId={materialId} />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={lmsTouchTarget}>
          {LMS_OFFLINE_COPY.close}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default MaterialOfflineSection;
