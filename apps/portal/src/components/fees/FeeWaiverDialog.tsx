/**
 * Fee waiver request dialog (feature 19 FR-020, FR-007), MUI v7 only.
 * Submits one exact waiver to POST /finance/waivers through the collection
 * client under a stable intent key (body `intent_id` + Idempotency-Key). It
 * reports success only after the server answers; an unknown outcome stays
 * "not confirmed yet" and a retry reuses the same intent. A waiver is its own
 * ledger fact: it is never shown as a payment.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PaymentsIcon from '@mui/icons-material/Payments';
import { useState, type FormEvent } from 'react';
import { requestWaiver } from '@/pages/finance/collection/collection-adjustments-api';
import { isCurrencyCode, isExactDecimal } from '@/pages/finance/collection/collection-money';
import { CollectionFailureNotice, CollectionOfflineBanner, MoneyText } from '@/pages/finance/collection/CollectionStates';
import { TARGET_SX } from '@/pages/finance/collection/CollectionStates.helpers';
import { useCollectionAction } from '@/pages/finance/collection/use-collection-action';
import type { WaiverRecord } from '@/pages/finance/collection/collection-types';

type WaiverType = 'partial' | 'full';

interface FeeWaiverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId?: string;
  studentName?: string;
  /** Outstanding amount of the obligation, exact decimal string. */
  totalAmount?: string;
  /** Currency of the obligation; never defaulted on the client. */
  currency?: string | null;
  onRequested?: (waiver: WaiverRecord) => void;
}

export function FeeWaiverDialog({
  open,
  onOpenChange,
  invoiceId,
  studentName,
  totalAmount = '0.00',
  currency,
  onRequested,
}: FeeWaiverDialogProps) {
  const [waiverType, setWaiverType] = useState<WaiverType>('partial');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [policyReference, setPolicyReference] = useState('');
  const [touched, setTouched] = useState(false);
  const code = (currency ?? '').toUpperCase();
  const requested = waiverType === 'full' ? totalAmount : amount.trim();
  // Exact decimal string, never parsed to a float; zero is not a waiver.
  const amountOk = isExactDecimal(requested) && !/^0*(\.0*)?$/.test(requested);
  const ready = Boolean(invoiceId) && isCurrencyCode(code);
  const valid = ready && amountOk && reason.trim().length > 0 && policyReference.trim().length > 0;

  const action = useCollectionAction((intentId) =>
    requestWaiver(intentId, {
      invoice_id: invoiceId ?? '',
      amount: requested,
      currency: code,
      reason: reason.trim(),
      policy_reference: policyReference.trim(),
    }),
  );

  const close = () => {
    if (action.phase !== 'failed' || action.failure?.kind !== 'indeterminate') action.abandon();
    onOpenChange(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    const row = await action.execute();
    if (row) onRequested?.(row);
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="fee-waiver-title" aria-describedby="fee-waiver-description" fullWidth maxWidth="sm">
      <Box component="form" noValidate onSubmit={(event) => { void submit(event); }}>
        <DialogTitle id="fee-waiver-title" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PaymentsIcon aria-hidden="true" sx={{ height: 20, width: 20 }} />
          Request a fee waiver
        </DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          <DialogContentText id="fee-waiver-description">
            Request a waiver{studentName ? ` for ${studentName}` : ''}. A second person must approve it. A
            waiver reduces what is owed; it is not a payment.
          </DialogContentText>
          <CollectionOfflineBanner online={action.online} />
          {!ready && (
            <Alert severity="info" role="status">
              This invoice has no recorded currency or reference, so a waiver cannot be requested here.
            </Alert>
          )}
          <Box>
            <Typography variant="body2" color="text.secondary" component="span">
              Outstanding:{' '}
            </Typography>
            <MoneyText money={ready ? { amount: totalAmount, currency: code } : null} variant="body2" />
          </Box>
          <FormControl>
            <FormLabel id="waiver-type-label">Waiver type</FormLabel>
            <RadioGroup
              row
              aria-labelledby="waiver-type-label"
              value={waiverType}
              onChange={(e) => setWaiverType(e.target.value as WaiverType)}
            >
              <FormControlLabel value="partial" control={<Radio />} label="Part of the amount" />
              <FormControlLabel value="full" control={<Radio />} label="The whole outstanding amount" />
            </RadioGroup>
          </FormControl>
          {waiverType === 'partial' && (
            <TextField
              label={`Waiver amount${code ? ` (${code})` : ''}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              error={touched && !amountOk}
              helperText="Exact amount, for example 500.00"
            />
          )}
          <TextField
            label="Waiver policy reference"
            value={policyReference}
            onChange={(e) => setPolicyReference(e.target.value)}
            required
            error={touched && policyReference.trim().length === 0}
            helperText="The school waiver policy this request follows"
          />
          <TextField
            label="Reason for the waiver"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={3}
            error={touched && reason.trim().length === 0}
          />
          {action.failure && (
            <CollectionFailureNotice failure={action.failure} onRetry={() => void action.execute()} />
          )}
          {action.phase === 'succeeded' && action.result && (
            <Alert severity="success" role="status">
              Waiver requested for{' '}
              <MoneyText money={{ amount: action.result.amount, currency: action.result.currency }} variant="body2" />
              . It waits for approval before it reduces what is owed.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close} sx={TARGET_SX}>
            {action.phase === 'succeeded' ? 'Close' : 'Cancel'}
          </Button>
          {action.phase !== 'succeeded' && (
            <Button
              type="submit"
              variant="contained"
              disabled={!ready || !action.online || action.phase === 'running'}
              sx={TARGET_SX}
            >
              Request waiver
            </Button>
          )}
        </DialogActions>
      </Box>
    </Dialog>
  );
}
