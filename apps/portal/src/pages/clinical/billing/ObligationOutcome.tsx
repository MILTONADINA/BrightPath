/**
 * US-07.8 obligation outcome: minimum financial fields only (item, currency,
 * amount, payer, states). No clinical linkage is shown, and billing state never
 * reads as a clinical outcome. An unconfirmed hand-off is shown as unconfirmed.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  isHandOffUnconfirmed,
  type ObligationDispatchState,
  type ObligationResult,
} from '@/hooks/clinical/useClinicalBilling';
import { StateChip, type StateTone } from '../emergency/ClinicalActionNotices';

export const OUTCOME_MESSAGES = {
  createdTitle: 'Charge created',
  item: 'Service item',
  amount: 'Amount',
  payer: 'Payer',
  handOffSent: 'Handed off to finance',
  handOffRefused: 'Hand-off refused',
  handOffUnconfirmed: 'Hand-off unconfirmed',
  open: 'Open',
  cancelled: 'Cancelled',
  stateUnknown: 'Status unknown',
  notOutcome: 'A charge never confirms whether any care was given or worked.',
  unconfirmedBody:
    "Don't submit this charge again. Finance must reconcile the hand-off first.",
  replayed: 'This charge was already created; nothing was charged twice.',
} as const;

const M = OUTCOME_MESSAGES;

export function handOffChip(state: ObligationDispatchState): { label: string; tone: StateTone } {
  if (state === 'sent') return { label: M.handOffSent, tone: 'done' };
  if (state === 'refused') return { label: M.handOffRefused, tone: 'refused' };
  return { label: M.handOffUnconfirmed, tone: 'unknown' };
}

function obligationChip(state: string): { label: string; tone: StateTone } {
  if (state === 'open') return { label: M.open, tone: 'waiting' };
  if (state === 'cancelled') return { label: M.cancelled, tone: 'refused' };
  return { label: M.stateUnknown, tone: 'unknown' };
}

export function ObligationOutcome({
  result,
  itemLabel,
  payerLabel,
}: {
  result: ObligationResult;
  itemLabel: string;
  payerLabel: string;
}) {
  const unconfirmed = isHandOffUnconfirmed(result.dispatch_state);
  return (
    <Alert
      severity={unconfirmed ? 'warning' : 'info'}
      icon={false}
      data-testid="obligation-outcome"
    >
      <AlertTitle>{M.createdTitle}</AlertTitle>
      <Box component="dl" sx={{ margin: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2 }}>
        <Typography component="dt">{M.item}</Typography>
        <Typography component="dd" sx={{ margin: 0 }}>{itemLabel}</Typography>
        <Typography component="dt">{M.amount}</Typography>
        <Typography component="dd" sx={{ margin: 0 }} data-testid="obligation-amount">
          {result.currency_code} {result.amount}
        </Typography>
        <Typography component="dt">{M.payer}</Typography>
        <Typography component="dd" sx={{ margin: 0 }}>{payerLabel}</Typography>
      </Box>
      <Box sx={{ marginBlock: 1 }}>
        <StateChip {...obligationChip(result.obligation_state)} testId="obligation-state-chip" />
        <StateChip {...handOffChip(result.dispatch_state)} testId="obligation-handoff-chip" />
      </Box>
      {unconfirmed && (
        <Typography component="p" data-testid="obligation-unconfirmed" sx={{ fontWeight: 600 }}>
          {M.unconfirmedBody}
        </Typography>
      )}
      <Typography component="p">{M.notOutcome}</Typography>
      {result.replayed && <Typography component="p">{M.replayed}</Typography>}
    </Alert>
  );
}
