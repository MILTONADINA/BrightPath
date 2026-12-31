import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EditNoteIcon from '@mui/icons-material/EditNote';
import { useStepUp } from '@/components/web-session/useStepUp';
import { mutationErrorMessage, formatInstant } from '@/pages/tenancy-lifecycle/platform/platform-lifecycle-shared';
import { newIntentId } from '@/pages/tenancy-lifecycle/lifecycle-screen-shared';
import { RETAINED_PATHS, publishDraft, type PolicyDraft } from './cancellation-policies-api';

interface DraftListProps {
  drafts: PolicyDraft[];
  userId: string | undefined;
  onPublished: (message: string) => void;
}

export default function DraftList({ drafts, userId, onPublished }: DraftListProps) {
  const [confirming, setConfirming] = useState<{ id: string; intentId: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // FR-049: the write needs a fresh PLATFORM_TENANT_LIFECYCLE step-up.
  const { runWithStepUp } = useStepUp();

  const publish = async () => {
    if (!confirming || saving) return;
    setSaving(true);
    setError(null);
    try {
      const { id, intentId } = confirming;
      const published = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () => publishDraft(id, intentId));
      setConfirming(null);
      onPublished(`Published as version ${published.version}.`);
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <List aria-label="Cancellation policy drafts">
        {drafts.map((draft) => (
          <ListItem key={draft.id} divider sx={{ display: 'block' }}>
            <Typography variant="subtitle2">
              Notice {draft.notice_period_days} days · appeal {draft.appeal_period_days} days · reactivation{' '}
              {draft.reactivation_window_days} days
            </Typography>
            <Typography variant="body2">
              Stays open: {draft.retained_paths.map((p) => RETAINED_PATHS[p] ?? p).join(', ') || 'nothing'}
            </Typography>
            <Typography variant="body2">Source: {draft.source_ref}. Reason: {draft.reason}</Typography>
            <Typography variant="body2">
              Drafted {formatInstant(draft.created_at)}
              {draft.effective_from ? `, in force from ${formatInstant(draft.effective_from)}` : ''}
              {draft.valid_to ? `, ends ${formatInstant(draft.valid_to)}` : ''}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mt: 1 }}>
              {draft.published_at ? (
                <>
                  <CheckCircleIcon fontSize="small" aria-hidden />
                  <Typography variant="body2">Published {formatInstant(draft.published_at)}</Typography>
                </>
              ) : (
                <>
                  <EditNoteIcon fontSize="small" aria-hidden />
                  <Typography variant="body2">Draft</Typography>
                  {draft.drafted_by === userId ? (
                    <Typography variant="body2">Another operator must publish your draft.</Typography>
                  ) : (
                    <Button variant="outlined" sx={{ minHeight: 48 }}
                      onClick={() => { setError(null); setConfirming({ id: draft.id, intentId: newIntentId() }); }}>
                      Publish
                    </Button>
                  )}
                </>
              )}
            </Box>
          </ListItem>
        ))}
      </List>
      <Dialog open={confirming !== null} onClose={saving ? undefined : () => setConfirming(null)}
        aria-labelledby="publish-policy-title">
        <DialogTitle id="publish-policy-title">Publish this policy?</DialogTitle>
        <DialogContent>
          <DialogContentText>A published policy cannot be edited.</DialogContentText>
          {error && <Alert severity="error" role="alert" sx={{ mt: 2 }}>{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button sx={{ minHeight: 48 }} disabled={saving} onClick={() => setConfirming(null)}>Cancel</Button>
          <Button sx={{ minHeight: 48 }} variant="contained" disabled={saving} onClick={() => void publish()}>
            Publish policy
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
