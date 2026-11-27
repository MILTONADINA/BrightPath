/**
 * FR-009 / US-01.9 — explicit publication of ONE approved grade version to its
 * exact audience. In FIRST_SCHOOL_PORTAL_V1 the only audience is authorized
 * staff (FR-014, O-01-2): no learner or guardian option is offered, and the
 * confirmation names the audience before anything is sent.
 */
import { useCallback, useEffect } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import {
  GRADE_PUBLICATION_AUDIENCES,
  publishGradeVersion,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-publication';
import { formatGradeValue, LifecycleErrorAlert } from './LifecycleAlerts';
import { useIntentAction } from './useIntentAction';

export const AUDIENCE_LABEL: Record<(typeof GRADE_PUBLICATION_AUDIENCES)[number], string> = {
  AUTHORIZED_STAFF: "This school's authorized staff only",
};

interface Props {
  open: boolean;
  version: GradeVersionView | null;
  onClose: () => void;
  onPublished: (published: GradeVersionView) => void;
}

export function PublishGradeDialog({ open, version, onClose, onPublished }: Props) {
  const run = useCallback(
    (intentId: string, versionId: string) =>
      publishGradeVersion(versionId, { intentId, audience: GRADE_PUBLICATION_AUDIENCES[0] }),
    [],
  );
  const action = useIntentAction(run);
  const { reset } = action;

  useEffect(() => {
    if (open) reset();
  }, [open, version?.id, reset]);

  const approved = version?.state === 'APPROVED';

  const handlePublish = async () => {
    if (!version || !approved) return;
    const out = await action.submit(version.id);
    if (out) onPublished(out);
  };

  return (
    <Dialog open={open} onClose={action.pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Publish grade</DialogTitle>
      <DialogContent>
        {version && (
          <Typography variant="body2" sx={{ mb: 1 }}>
            Version {version.version}: {formatGradeValue(version.value, version.max_value)}
          </Typography>
        )}
        <Alert severity="info" data-testid="publish-audience" sx={{ mb: 1 }}>
          Audience: <strong>{AUDIENCE_LABEL.AUTHORIZED_STAFF}</strong>. No learner or guardian sees
          this grade through BrightPath in this release.
        </Alert>
        {!approved && (
          <Alert severity="warning" data-testid="publish-not-approved">
            Only an approved version can be published. Draft, submitted, rejected, withdrawn or
            stale versions are never published.
          </Alert>
        )}
        {action.locked && (
          <Alert severity="warning" sx={{ mt: 1 }}>
            Retrying sends the same request id, so the grade cannot be published twice.
          </Alert>
        )}
        <LifecycleErrorAlert error={action.error} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={action.pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => { void handlePublish(); }}
          disabled={!approved || action.pending}
          data-testid="publish-confirm"
        >
          {action.locked ? 'Retry publish' : 'Publish to authorized staff'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
