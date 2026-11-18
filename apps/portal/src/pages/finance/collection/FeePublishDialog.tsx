/**
 * Publish confirmation (US-19.2 portal half). States that the version will be
 * frozen and existing invoices do not change. A concurrent publish answers
 * 409 and the dialog shows the conflict instead of retrying with a new
 * intent; a lost response keeps the same intent for a safe retry.
 */
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { publishFeeDraft } from './collection-api';
import type { FeeDraftSummary, FeePolicyVersion } from './collection-types';
import { CollectionFailureNotice, TARGET_SX } from './CollectionStates';
import { useCollectionAction } from './use-collection-action';

export function FeePublishDialog({
  draft,
  open,
  onClose,
  onPublished,
}: {
  draft: FeeDraftSummary;
  open: boolean;
  onClose: () => void;
  onPublished: (version: FeePolicyVersion) => void;
}) {
  const action = useCollectionAction((intentId) =>
    publishFeeDraft(intentId, draft.id, draft.version),
  );
  const blocked = draft.ambiguities.length > 0;
  const period = draft.scope.period ?? 'the period named in this draft';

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
    <Dialog open={open} onClose={close} aria-labelledby="fee-publish-title" aria-describedby="fee-publish-body">
      <DialogTitle id="fee-publish-title">Publish this fee version?</DialogTitle>
      <DialogContent>
        <DialogContentText id="fee-publish-body">
          Publishing freezes this fee for {period}. This version will be frozen and cannot be
          edited. Existing invoices do not change.
        </DialogContentText>
        {blocked && (
          <DialogContentText role="alert" sx={{ mt: 2 }}>
            This draft has unresolved details and cannot be published yet.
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
          disabled={blocked || !action.online || action.phase === 'running' || action.failure?.kind === 'conflict'}
          sx={TARGET_SX}
        >
          {action.phase === 'running' ? 'Publishing…' : 'Publish and freeze'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
