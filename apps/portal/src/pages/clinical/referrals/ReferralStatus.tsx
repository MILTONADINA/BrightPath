/**
 * US-07.7 referral status: dispatch outcome and clinician follow-up are two
 * separate chips. No chip or text ever says the external clinician received
 * the referral.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type {
  ReferralDispatchState,
  ReferralFollowUpState,
  ReferralResult,
} from '@/hooks/clinical/useClinicalReferrals';
import { StateChip, type StateTone } from '../emergency/ClinicalActionNotices';

export const REFERRAL_STATUS_MESSAGES = {
  dispatchPending: 'Dispatch pending',
  dispatchUnconfirmed: 'Dispatch unconfirmed',
  dispatchSent: 'Sent, not confirmed',
  dispatchRefused: 'Dispatch refused',
  followUpPending: 'Follow-up pending',
  followUpClosed: 'Follow-up closed',
  followUpUnknown: 'Follow-up status unknown',
  sentExplained: 'Sent, not confirmed. The recipient has not acknowledged yet.',
  noReceipt:
    "BrightPath can't confirm the external clinician received this referral. The recipient gets only these fields and no other access to the learner's records.",
  savedTitle: 'Referral saved',
  version: 'Version',
  replayed: 'This referral was already saved; nothing was sent twice.',
  unreconciledTitle: 'Dispatch unconfirmed',
  unreconciledBody:
    "This referral can't be changed or sent again until its dispatch is reconciled. Ask your clinical lead to reconcile it.",
} as const;

const M = REFERRAL_STATUS_MESSAGES;

export function dispatchChip(state: ReferralDispatchState): { label: string; tone: StateTone } {
  switch (state) {
    case 'pending':
      return { label: M.dispatchPending, tone: 'waiting' };
    case 'sent':
      return { label: M.dispatchSent, tone: 'waiting' };
    case 'refused':
      return { label: M.dispatchRefused, tone: 'refused' };
    default:
      // outcome_unknown or any unrecognised value: unconfirmed, never "delivered".
      return { label: M.dispatchUnconfirmed, tone: 'unknown' };
  }
}

export function followUpChip(state: ReferralFollowUpState): { label: string; tone: StateTone } {
  if (state === 'open') return { label: M.followUpPending, tone: 'waiting' };
  if (state === 'closed') return { label: M.followUpClosed, tone: 'done' };
  return { label: M.followUpUnknown, tone: 'unknown' };
}

export function ReferralStatusCard({ result }: { result: ReferralResult }) {
  return (
    <Alert severity="info" data-testid="referral-status" icon={false}>
      <AlertTitle>
        {M.savedTitle} ({M.version} {result.version_no})
      </AlertTitle>
      <Box sx={{ marginBlock: 1 }}>
        <StateChip {...dispatchChip(result.dispatch_state)} testId="referral-dispatch-chip" />
        <StateChip {...followUpChip(result.follow_up_state)} testId="referral-follow-up-chip" />
      </Box>
      {result.dispatch_state === 'sent' && <Typography component="p">{M.sentExplained}</Typography>}
      <Typography component="p">{M.noReceipt}</Typography>
      {result.replayed && <Typography component="p">{M.replayed}</Typography>}
    </Alert>
  );
}

export function DispatchUnreconciledNotice() {
  return (
    <Alert severity="warning" data-testid="referral-unreconciled" sx={{ marginBlock: 2 }}>
      <AlertTitle>{M.unreconciledTitle}</AlertTitle>
      {M.unreconciledBody}
    </Alert>
  );
}
