/**
 * Dialog components for Alumni Dashboard:
 * CreateAlumniEventDialog (feature 46 event editor)
 */

import MuiDialog from '@mui/material/Dialog';
import MuiDialogContent from '@mui/material/DialogContent';
import MuiDialogTitle from '@mui/material/DialogTitle';
import { AlumniEventEditor } from './events/editor/AlumniEventEditor';

// RecordDonationDialog was removed (feature 44, US-44.3, FR-005): it posted a
// typed amount to POST /alumni/:alumniId/contributions, which the backend
// refuses. Money is recorded only by linking a finance settlement
// (contributions/AttachSettlementDialog); goods and service offers use
// contributions/OfferContributionDialog. Neither accepts a typed amount.


/**
 * Feature 46 (US-46.1..US-46.3): opens the versioned alumni event editor. The
 * old free-text location and date-only `event_date` form is gone: the backend
 * refuses both, and an event is now a draft that publishes one exact version.
 */
export function CreateAlumniEventDialog({
  open,
  onOpenChange,
  eventId = null,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId?: string | null;
}) {
  const close = () => onOpenChange(false);
  return (
    <MuiDialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="md"
      scroll="paper"
      aria-labelledby="alumni-event-editor-title"
    >
      <MuiDialogTitle id="alumni-event-editor-title">
        {eventId ? 'Edit alumni event' : 'Create alumni event'}
      </MuiDialogTitle>
      <MuiDialogContent dividers>
        {open && <AlumniEventEditor eventId={eventId} onClose={close} />}
      </MuiDialogContent>
    </MuiDialog>
  );
}
