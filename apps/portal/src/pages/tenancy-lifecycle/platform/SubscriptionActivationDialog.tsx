/**
 * Operator activation of subscription terms (feature 36 FR-006,
 * BP-SAAS-ACTIVATE-001, US-36.2). The operator chooses one approved offer
 * addressed to the tenant (from the activation's own supporting read, so the
 * catalogue capability is not needed) and, for a charged offer, the conclusive collection
 * evidence reference. Choosing an offer grants nothing; only the server's
 * answer (active, or pending_evidence until collection is conclusive) counts.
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
import TextField from '@mui/material/TextField';
import { compareExactMoney } from '@/lib/exact-money';
import { useStepUp } from '@/components/web-session/useStepUp';
import ExactLiteralConfirm from '../ExactLiteralConfirm';
import { OFFLINE_COPY, isOnline, literalMatches, newIntentId } from '../lifecycle-screen-shared';
import OfferChoiceField from './OfferChoiceField';
import {
  mutationErrorMessage,
  offerTermsDigest,
  postIntent,
  type CommercialOffer,
} from './platform-lifecycle-shared';

export interface ActivatedTerms {
  id: string;
  state: 'active' | 'pending_evidence' | string;
  offer_id?: string;
}

interface SubscriptionActivationDialogProps {
  open: boolean;
  tenantId: string;
  tenantName: string;
  onClose: () => void;
  onDone: (terms: ActivatedTerms) => void;
}

function isCharged(offer: CommercialOffer | null): boolean {
  return offer !== null && offer.price_amount !== null && compareExactMoney(offer.price_amount, '0') === 1;
}

export default function SubscriptionActivationDialog({
  open,
  tenantId,
  tenantName,
  onClose,
  onDone,
}: SubscriptionActivationDialogProps) {
  const [offer, setOffer] = useState<CommercialOffer | null>(null);
  const [evidence, setEvidence] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draft = { offer, evidence, confirmation };
  const markSaved = useUnsavedDraft(draft, saving);
  const leave = useGuardedLeave();
  const close = () => { if (!saving) void leave(async () => onClose()); };
  // LB-06-F08: activation needs a fresh PLATFORM_TENANT_LIFECYCLE step-up.
  const { runWithStepUp } = useStepUp();

  useEffect(() => {
    if (!open) return;
    setOffer(null);
    markSaved({ offer: null, evidence: '', confirmation: '' });
    setEvidence('');
    setConfirmation('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, markSaved]);

  const charged = isCharged(offer);
  const literal = offer ? `${offer.offer_key} v${offer.version}` : '';
  const evidenceOk = !charged || (evidence.trim().length >= 1 && evidence.trim().length <= 200);
  const ready = offer !== null && evidenceOk && literalMatches(confirmation, literal) && !saving;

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
      const digest = await offerTermsDigest(offer);
      const body: Record<string, unknown> = {
        offer_id: offer.id,
        offer_version: offer.version,
        terms_digest: digest,
      };
      if (evidence.trim() !== '') body.evidence_ref = evidence.trim();
      const terms = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () =>
        postIntent<ActivatedTerms>(`/platform/tenants/${tenantId}/subscriptions`, body, intentId),
      );
      markSaved(draft);
      onDone(terms);
    } catch (err) {
      // Input and intent are preserved so a retry replays the same request.
      setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      aria-labelledby="subscription-activation-title"
      fullWidth
      maxWidth="sm"
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <DialogTitle id="subscription-activation-title">Activate terms for {tenantName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>
              Terms activate only from an approved offer. A charged offer stays pending until the
              collection evidence is conclusive; no plan text or selection grants access by itself.
            </DialogContentText>
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            <OfferChoiceField
              id="subscription-activation-offer"
              tenantId={tenantId}
              source="activation"
              value={offer?.id ?? ''}
              onChange={(next) => {
                setOffer(next);
                setConfirmation('');
              }}
              disabled={saving}
            />
            {offer && (
              <TextField
                id="subscription-activation-evidence"
                label={charged ? 'Collection evidence reference' : 'Collection evidence reference (not needed for a no-charge agreement)'}
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                required={charged}
                disabled={saving}
                inputProps={{ maxLength: 200 }}
                helperText={
                  charged
                    ? 'Required. The reference of the confirmed collection for this exact amount and currency.'
                    : 'Leave empty for an approved no-charge agreement.'
                }
                fullWidth
              />
            )}
            {offer && (
              <ExactLiteralConfirm
                id="subscription-activation-confirm"
                literal={literal}
                instruction="Type the offer key and version exactly to confirm these terms."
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
            Activate terms
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
