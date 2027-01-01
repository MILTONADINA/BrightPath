/**
 * Operator trial start (feature 36 FR-011/FR-012 via US-36.2; offer choice per
 * FR-006/FR-008). A trial starts only from an approved offer's own trial
 * terms; the length and conversion come from the offer, never from this form.
 * A duplicate start with the same intent returns the same trial.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ExactLiteralConfirm from '../ExactLiteralConfirm';
import { OFFLINE_COPY, isOnline, literalMatches } from '../lifecycle-screen-shared';
import OfferChoiceField from './OfferChoiceField';
import {
  mutationErrorMessage,
  offerTermsDigest,
  postIntent,
  type CommercialOffer,
} from './platform-lifecycle-shared';

export interface StartedTrial {
  id: string;
  state?: string;
  starts_at?: string;
  ends_at?: string;
}

interface TrialStartDialogProps {
  open: boolean;
  tenantId: string;
  tenantName: string;
  onClose: () => void;
  onDone: (trial: StartedTrial) => void;
}

import { useOperatorConfirmation } from './useOperatorConfirmation';
import { useIntentPerContent } from './useIntentPerContent';

export default function TrialStartDialog({ open, tenantId, tenantName, onClose, onDone }: TrialStartDialogProps) {
  const [offer, setOffer] = useState<CommercialOffer | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const intentFor = useIntentPerContent();
  const confirmOperator = useOperatorConfirmation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draft = { offer, confirmation };
  const markSaved = useUnsavedDraft(draft, saving);
  const leave = useGuardedLeave();
  const close = () => { if (!saving) void leave(async () => onClose()); };

  useEffect(() => {
    if (!open) return;
    setOffer(null);
    markSaved({ offer: null, confirmation: '' });
    setConfirmation('');
    setError(null);
  }, [open, markSaved]);

  const literal = offer ? `${offer.offer_key} v${offer.version}` : '';
  const ready = offer !== null && literalMatches(confirmation, literal) && !saving;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || offer === null) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await confirmOperator();
      const digest = await offerTermsDigest(offer);
      const path = `/platform/tenants/${tenantId}/trials`;
      const body = { offer_id: offer.id, offer_version: offer.version, terms_digest: digest };
      const trial = await postIntent<StartedTrial>(path, body, intentFor([path, body]));
      markSaved(draft);
      onDone(trial);
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="trial-start-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="trial-start-title">Start a trial for {tenantName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>
              The trial length and what happens at its end come only from the approved offer. A trial
              is never extended or silently converted.
            </DialogContentText>
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            <OfferChoiceField
              id="trial-start-offer"
              tenantId={tenantId}
              value={offer?.id ?? ''}
              onChange={(next) => {
                setOffer(next);
                setConfirmation('');
              }}
              requireTrialTerms
              source="trial"
              disabled={saving}
            />
            {offer && (
              <Typography variant="body2">
                Trial terms: {offer.trial_days} days; at the end: {offer.trial_conversion === 'none' ? 'no automatic conversion' : offer.trial_conversion}.
              </Typography>
            )}
            {offer && (
              <ExactLiteralConfirm
                id="trial-start-confirm"
                literal={literal}
                instruction="Type the offer key and version exactly to confirm the trial terms."
                value={confirmation}
                onChange={setConfirmation}
                disabled={saving}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={saving}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!ready}
            startIcon={saving ? <CircularProgress size={16} /> : undefined}
          >
            Start trial
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
