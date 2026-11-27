/**
 * US-07.8 / FR-008: create a clinical-service obligation for finance.
 *
 * The form asks only for the approved item, currency, amount and payer (plus
 * the learner and encounter references the backend contract requires). There
 * is no clinical text anywhere on this screen. PAYER_AUTHORITY_MISSING and
 * ITEM_NOT_APPROVED are shown as refusals; an unconfirmed hand-off is shown as
 * unconfirmed and the submit stays disabled. Online only.
 */
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  BILLING_REFUSAL_CODES,
  isAmountValid,
  isHandOffUnconfirmed,
  useClinicalPayers,
  useClinicalServiceItems,
  useCreateClinicalObligation,
  type CreateObligationInput,
  type ObligationResult,
} from '@/hooks/clinical/useClinicalBilling';
import { isUuid, useIntentFlow, type ClinicalError } from '../emergency/clinicalActionShared';
import { ClinicalErrorNotice, OutcomeRegion } from '../emergency/ClinicalActionNotices';
import { ObligationOutcome } from './ObligationOutcome';

export const BILLING_MESSAGES = {
  title: 'Clinic service charge',
  financeOnly:
    'Only the service item, currency, amount and payer are used here. No clinical details are shown or sent.',
  learnerLabel: 'Learner reference',
  encounterLabel: 'Clinic visit reference',
  referenceInvalid: 'Enter a valid reference.',
  itemLabel: 'Approved service item',
  itemsUnavailable: 'No approved service items are available, so no charge can be created yet.',
  currencyLabel: 'Currency',
  amountLabel: 'Amount',
  amountHelp: 'A positive amount with up to 2 decimal places.',
  amountInvalid: 'Enter a positive amount with up to 2 decimal places.',
  payerLabel: 'Payer',
  payersUnavailable: 'No payers with current authority are available.',
  submit: 'Create charge',
  another: 'Create another charge',
  payerRefused: "Nothing was charged. This payer doesn't have current authority.",
  itemRefused: "Nothing was charged. This service item isn't approved in this currency.",
  conflict:
    "Nothing new was charged. The item or payer may not be approved, or an earlier charge for this service isn't confirmed yet. Ask finance to reconcile before trying again.",
} as const;

function billingCopy(error: ClinicalError): string | null {
  if (error.code === 'PAYER_AUTHORITY_MISSING') return BILLING_MESSAGES.payerRefused;
  if (error.code === 'ITEM_NOT_APPROVED') return BILLING_MESSAGES.itemRefused;
  if (error.kind === 'conflict') return BILLING_MESSAGES.conflict;
  return null;
}

export default function ClinicalBillingPage() {
  const M = BILLING_MESSAGES;
  const [params] = useSearchParams();
  const items = useClinicalServiceItems();
  const payers = useClinicalPayers();
  const [learnerId, setLearnerId] = useState(params.get('learner_id') ?? '');
  const [encounterId, setEncounterId] = useState(params.get('encounter_id') ?? '');
  const [itemRef, setItemRef] = useState('');
  const [currency, setCurrency] = useState('');
  const [amount, setAmount] = useState('');
  const [payerRef, setPayerRef] = useState('');
  const [result, setResult] = useState<ObligationResult | null>(null);
  const [conflictLocked, setConflictLocked] = useState(false);
  const flow = useIntentFlow<CreateObligationInput>(BILLING_REFUSAL_CODES);
  const mutation = useCreateClinicalObligation();

  const item = items.options.find((o) => o.service_item_ref === itemRef);
  const payer = payers.options.find((o) => o.payer_ref === payerRef);
  const busy = mutation.isPending;
  const handOffOpen = result !== null && isHandOffUnconfirmed(result.dispatch_state);
  const formOk =
    isUuid(learnerId) &&
    isUuid(encounterId) &&
    items.available &&
    payers.available &&
    Boolean(item && item.currencies.includes(currency)) &&
    Boolean(payer) &&
    isAmountValid(amount);
  const canSubmit =
    formOk && !busy && !flow.locked && !flow.releaseBlocked && !conflictLocked && result === null;

  const send = (payload: CreateObligationInput) => {
    mutation.mutate(payload, {
      onSuccess: (data) => {
        flow.succeeded();
        setResult(data);
      },
      onError: (err) => {
        const classified = flow.failed(err, payload);
        // A generic conflict may be an unreconciled earlier charge: never repeatable.
        if (classified.kind === 'conflict') setConflictLocked(true);
      },
    });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    send({
      learner_id: learnerId.trim(),
      encounter_id: encounterId.trim(),
      intent_id: flow.intentId,
      service_item_ref: itemRef,
      currency_code: currency,
      amount,
      payer_ref: payerRef,
    });
  };

  const startAnother = () => {
    setResult(null);
    setAmount('');
    flow.clearError();
  };

  const disabled = busy || flow.locked !== null || result !== null || conflictLocked;
  const locked = flow.locked;
  const refBad = (v: string) => v !== '' && !isUuid(v);

  return (
    <Box component="main" sx={{ maxWidth: 720, marginInline: 'auto', paddingInline: 2, paddingBlock: 3 }}>
      <Typography variant="h4" component="h1" sx={{ marginBlockEnd: 2 }}>
        {M.title}
      </Typography>
      <Alert severity="info" data-testid="billing-finance-only" sx={{ marginBlockEnd: 2 }}>
        {M.financeOnly}
      </Alert>

      <Box component="form" noValidate onSubmit={onSubmit} aria-label={M.title}>
        <TextField
          label={M.learnerLabel}
          value={learnerId}
          onChange={(e) => setLearnerId(e.target.value)}
          error={refBad(learnerId)}
          helperText={refBad(learnerId) ? M.referenceInvalid : ' '}
          disabled={disabled}
          required
          fullWidth
          margin="normal"
          inputProps={{ autoComplete: 'off' }}
        />
        <TextField
          label={M.encounterLabel}
          value={encounterId}
          onChange={(e) => setEncounterId(e.target.value)}
          error={refBad(encounterId)}
          helperText={refBad(encounterId) ? M.referenceInvalid : ' '}
          disabled={disabled}
          required
          fullWidth
          margin="normal"
          inputProps={{ autoComplete: 'off' }}
        />
        <TextField
          select
          label={M.itemLabel}
          value={itemRef}
          onChange={(e) => {
            setItemRef(e.target.value);
            setCurrency('');
          }}
          helperText={items.available ? ' ' : M.itemsUnavailable}
          error={!items.available}
          disabled={disabled || !items.available}
          required
          fullWidth
          margin="normal"
          SelectProps={{ inputProps: { 'data-testid': 'billing-item' } }}
        >
          {items.options.map((o) => (
            <MenuItem key={o.service_item_ref} value={o.service_item_ref}>{o.label}</MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label={M.currencyLabel}
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          disabled={disabled || !item}
          required
          fullWidth
          margin="normal"
          SelectProps={{ inputProps: { 'data-testid': 'billing-currency' } }}
        >
          {(item?.currencies ?? []).map((c) => (
            <MenuItem key={c} value={c}>{c}</MenuItem>
          ))}
        </TextField>
        <TextField
          label={M.amountLabel}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={amount !== '' && !isAmountValid(amount)}
          helperText={amount !== '' && !isAmountValid(amount) ? M.amountInvalid : M.amountHelp}
          disabled={disabled}
          required
          fullWidth
          margin="normal"
          inputProps={{ inputMode: 'decimal', autoComplete: 'off' }}
        />
        <TextField
          select
          label={M.payerLabel}
          value={payerRef}
          onChange={(e) => setPayerRef(e.target.value)}
          helperText={payers.available ? ' ' : M.payersUnavailable}
          error={!payers.available}
          disabled={disabled || !payers.available}
          required
          fullWidth
          margin="normal"
          SelectProps={{ inputProps: { 'data-testid': 'billing-payer' } }}
        >
          {payers.options.map((o) => (
            <MenuItem key={o.payer_ref} value={o.payer_ref}>{o.label}</MenuItem>
          ))}
        </TextField>
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={!canSubmit}
          sx={{ minHeight: 48, marginBlockStart: 2 }}
        >
          {M.submit}
        </Button>
      </Box>

      <OutcomeRegion>
        {flow.error && (
          <ClinicalErrorNotice
            error={flow.error}
            copyFor={billingCopy}
            onRetrySame={locked ? () => send(locked) : undefined}
            retryDisabled={busy}
          />
        )}
        {result && (
          <ObligationOutcome
            result={result}
            itemLabel={item?.label ?? result.service_item_ref}
            payerLabel={payer?.label ?? result.payer_ref}
          />
        )}
        {result && !handOffOpen && (
          <Button variant="text" onClick={startAnother} sx={{ minHeight: 48 }}>
            {M.another}
          </Button>
        )}
      </OutcomeRegion>
    </Box>
  );
}
