/**
 * Publish confirmation (FR-016). The request carries the draft's current
 * `revision` as `expected_revision`, the compare-and-set the publish route
 * declares. A concurrent publish answers 409 and the dialog shows the
 * conflict instead of retrying with a new intent; a lost response keeps the
 * same intent for a safe retry.
 */
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { publishFeeDraft } from './collection-api';
import type { FeePolicyVersion } from './collection-types';
import { CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { useCollectionAction } from './use-collection-action';

export function FeePublishDialog({
  draft,
  open,
  onClose,
  onPublished,
}: {
  draft: FeePolicyVersion;
  open: boolean;
  onClose: () => void;
  onPublished: (version: FeePolicyVersion) => void;
}) {
  const action = useCollectionAction((intentId) =>
    publishFeeDraft(intentId, draft.id, draft.revision)
  );
  // Only a draft row can publish; a frozen version is listed but never edited.
  const blocked = draft.status !== 'draft';

  const close = () => {
    // A kept intent for an unconfirmed publish stays valid only while open.
    action.abandon();
    onClose();
  };

  const confirm = async () => {
    const version = await action.execute();
    if (version) onPublished(version);
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      aria-labelledby="fee-publish-title"
      aria-describedby="fee-publish-body"
    >
      <DialogTitle id="fee-publish-title">Publish this fee version?</DialogTitle>
      <DialogContent>
        <DialogContentText id="fee-publish-body">
          Publishing freezes {draft.name} for the {draft.academic_year_id} academic year. This
          version will be frozen and cannot be edited. Existing invoices do not change.
        </DialogContentText>
        {blocked && (
          <DialogContentText role="alert" sx={{ mt: 2 }}>
            This fee is already published and cannot be published again.
          </DialogContentText>
        )}
        {!blocked && draft.preview_incomplete && (
          <DialogContentText role="alert" sx={{ mt: 2 }}>
            These fees cannot be published: {(draft.missing_fees ?? []).join(', ')}. Change the
            draft first.
          </DialogContentText>
        )}
        {action.failure && (
          <CollectionFailureNotice
            failure={action.failure}
            onRetry={action.failure.kind === 'indeterminate' ? () => void confirm() : undefined}
            retryLabel="Check again"
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} sx={TARGET_SX}>
          Cancel
        </Button>
        <Button
          onClick={() => void confirm()}
          variant="contained"
          disabled={
            blocked ||
            draft.preview_incomplete === true ||
            !action.online ||
            action.phase === 'running' ||
            action.failure?.kind === 'conflict'
          }
          sx={TARGET_SX}
        >
          {action.phase === 'running' ? 'Publishing…' : 'Publish and freeze'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
