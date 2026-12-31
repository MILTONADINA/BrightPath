/**
 * Approve a draft offer (feature 36 FR-008, O-36-6). The approver must be a
 * different operator from the author; the server enforces that and refuses
 * with SAAS.OFFER.APPROVAL_CONFLICT. An approved offer is immutable.
 */
import { useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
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
import { OFFLINE_COPY, isOnline, literalMatches, newIntentId } from '../lifecycle-screen-shared';
import { formatInstant, mutationErrorMessage, postIntent, type CommercialOffer } from './platform-lifecycle-shared';

interface OfferApprovalDialogProps {
  open: boolean;
  offer: CommercialOffer | null;
  onClose: () => void;
  onDone: (offer: CommercialOffer) => void;
}

import { useOperatorConfirmation } from './useOperatorConfirmation';

export default function OfferApprovalDialog({ open, offer, onClose, onDone }: OfferApprovalDialogProps) {
  const [confirmation, setConfirmation] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const confirmOperator = useOperatorConfirmation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmation('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, offer?.id]);

  const literal = offer ? `${offer.offer_key} v${offer.version}` : '';
  const ready = offer !== null && offer.state === 'draft' && literalMatches(confirmation, literal) && !saving;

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
      const approved = await postIntent<CommercialOffer>(
        `/platform/commercial-offers/${offer.id}/approve`,
        {},
        intentId,
      );
      onDone(approved);
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} aria-labelledby="offer-approval-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="offer-approval-title">Approve offer {literal}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>
              You must not be the operator who drafted this offer. Once approved, these terms cannot be
              changed; a correction is a new version.
            </DialogContentText>
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            {offer && (
              <Stack component="dl" spacing={0.5} sx={{ m: 0 }}>
                {[
                  ['Plan', offer.plan_code],
                  ['Tenant', offer.eligible_tenant_id],
                  ['Country / currency', `${offer.country_code} / ${offer.currency}`],
                  ['Price', offer.price_amount === null ? 'Unpriced' : `${offer.currency} ${offer.price_amount} per ${offer.billing_period}`],
                  ['Tax', `${offer.tax_code} at ${offer.tax_rate}`],
                  ['Trial', offer.trial_days === null ? 'No trial' : `${offer.trial_days} days, no automatic conversion`],
                  ['Valid', `${formatInstant(offer.valid_from)} to ${formatInstant(offer.valid_to)}`],
                  ['Written terms', offer.terms_ref],
                ].map(([term, detail]) => (
                  <Box key={term}>
                    <Typography component="dt" variant="body2" sx={{ display: 'inline', fontWeight: 600 }}>{term}: </Typography>
                    <Typography component="dd" variant="body2" sx={{ display: 'inline', m: 0 }}>{detail}</Typography>
                  </Box>
                ))}
              </Stack>
            )}
            {offer && offer.state !== 'draft' && (
              <Alert severity="info">Only a draft offer can be approved.</Alert>
            )}
            <ExactLiteralConfirm
              id="offer-approval-confirm"
              literal={literal}
              instruction="Type the offer key and version exactly to approve these terms."
              value={confirmation}
              onChange={setConfirmation}
              disabled={saving}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!ready}
            startIcon={saving ? <CircularProgress size={16} /> : undefined}
          >
            Approve
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
