/**
 * Draft one versioned commercial offer (feature 36 FR-008,
 * BP-SAAS-CATALOG-001). A draft is never visible to a tenant; a second
 * operator must approve it. Eligibility is one tenant (no wildcard).
 */
import { useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useStepUp } from '@/components/web-session/useStepUp';
import { OFFLINE_COPY, isOnline, newIntentId } from '../lifecycle-screen-shared';
import { BILLING_PERIODS, emptyOfferForm, offerBody, validateOfferForm, type OfferFormValues } from './offer-form';
import { mutationErrorMessage, postIntent, type CommercialOffer } from './platform-lifecycle-shared';

interface OfferCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onDone: (offer: CommercialOffer) => void;
  /** The tenant the offer is for, carried from a server answer; the field is then read-only. */
  tenantId?: string;
}

type FieldSpec = { name: keyof OfferFormValues; label: string; type?: string; multiline?: boolean; help?: string };

const FIELDS: FieldSpec[] = [
  { name: 'offer_key', label: 'Offer key', help: 'Stable key; each new draft of the key is a new version.' },
  { name: 'plan_code', label: 'Plan code' },
  { name: 'eligible_tenant_id', label: 'Eligible tenant id', help: 'The single tenant this offer is addressed to.' },
  { name: 'country_code', label: 'Country (ISO 3166-1 alpha-2)' },
  { name: 'currency', label: 'Currency (ISO 4217)' },
  { name: 'price_amount', label: 'Price', help: 'Exact amount; 0 only for an approved no-charge agreement.' },
  { name: 'tax_code', label: 'Tax code' },
  { name: 'tax_rate', label: 'Tax rate', help: 'Decimal, for example 0.16.' },
  { name: 'trial_days', label: 'Trial days (optional)', help: 'Empty means no trial. A trial never converts automatically.' },
  { name: 'terms_ref', label: 'Written terms reference' },
  { name: 'valid_from', label: 'Valid from (your local time)', type: 'datetime-local' },
  { name: 'valid_to', label: 'Valid to (your local time)', type: 'datetime-local' },
  { name: 'entitlements', label: 'Entitlements (JSON object)', multiline: true },
];

export default function OfferCreateDialog({ open, onClose, onDone, tenantId }: OfferCreateDialogProps) {
  const { runWithStepUp } = useStepUp();
  const [values, setValues] = useState<OfferFormValues>(emptyOfferForm);
  const [touched, setTouched] = useState(false);
  const [intentId, setIntentId] = useState(newIntentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValues({ ...emptyOfferForm(), eligible_tenant_id: tenantId ?? '' });
    setTouched(false);
    setError(null);
    setIntentId(newIntentId());
  }, [open, tenantId]);

  const errors = validateOfferForm(values);
  const valid = Object.keys(errors).length === 0;
  const set = (name: keyof OfferFormValues, value: string) => setValues((prev) => ({ ...prev, [name]: value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!valid || saving) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // Catalogue writes need a fresh PLATFORM_TENANT_LIFECYCLE step-up (LB-06-F08).
      const offer = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () =>
        postIntent<CommercialOffer>('/platform/commercial-offers', offerBody(values), intentId),
      );
      onDone(offer);
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} aria-labelledby="offer-create-title" fullWidth maxWidth="md">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="offer-create-title">Draft a commercial offer</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            A draft is never shown to a tenant. A different operator must approve it before it can
            become subscription terms, and approved offers cannot be edited.
          </DialogContentText>
          {error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
          <Grid container spacing={2}>
            {FIELDS.map((field) => {
              const message = touched ? errors[field.name] : undefined;
              return (
                <Grid key={field.name} size={{ xs: 12, sm: field.multiline ? 12 : 6 }}>
                  <TextField
                    id={`offer-create-${field.name}`}
                    label={field.label}
                    type={field.type}
                    value={values[field.name]}
                    onChange={(e) => set(field.name, e.target.value)}
                    InputLabelProps={field.type ? { shrink: true } : undefined}
                    multiline={field.multiline}
                    minRows={field.multiline ? 3 : undefined}
                    error={Boolean(message)}
                    helperText={message ?? field.help ?? ' '}
                    required={field.name !== 'trial_days'}
                    disabled={saving}
                    slotProps={{ htmlInput: { readOnly: field.name === 'eligible_tenant_id' && Boolean(tenantId) } }}
                    fullWidth
                  />
                </Grid>
              );
            })}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                id="offer-create-billing_period"
                label="Billing period"
                value={values.billing_period}
                onChange={(e) => set('billing_period', e.target.value)}
                disabled={saving}
                fullWidth
              >
                {BILLING_PERIODS.map((p) => (
                  <MenuItem key={p} value={p}>{p}</MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving || (touched && !valid)}
            startIcon={saving ? <CircularProgress size={16} /> : undefined}
          >
            Save draft
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
