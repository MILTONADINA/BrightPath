/**
 * US-07.7 / FR-007: issue or update a minimum-data referral.
 *
 * Only the minimum fields leave the platform; the screen never claims the
 * external clinician received the referral; dispatch outcome and follow-up are
 * separate chips. An unconfirmed dispatch (state `outcome_unknown`, or a 409 on
 * update) makes the referral non-repeatable until it is reconciled. Online
 * only: nothing is saved locally.
 */
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  REFERRAL_DISPATCH_UNCONFIRMED_CODES,
  REFERRAL_LIMITS as L,
  isDispatchUnreconciled,
  useIssueReferral,
  useUpdateReferral,
  type IssueReferralInput,
  type ReferralResult,
  type UpdateReferralInput,
} from '@/hooks/clinical/useClinicalReferrals';
import { isUuid, useIntentFlow, type ClinicalError } from '../emergency/clinicalActionShared';
import { ClinicalErrorNotice, OutcomeRegion } from '../emergency/ClinicalActionNotices';
import { DispatchUnreconciledNotice, ReferralStatusCard } from './ReferralStatus';

export const REFERRAL_MESSAGES = {
  title: 'Clinical referral',
  minimumData:
    'Send only what the recipient needs. Never paste the whole health record, past diagnoses or unrelated notes.',
  learnerLabel: 'Learner reference',
  learnerInvalid: 'Enter a valid learner reference.',
  recipientLabel: 'Recipient reference',
  recipientHelp: 'The registered recipient. Their authority is checked when you save.',
  purposeLabel: 'Purpose code',
  summaryLabel: 'Minimum information for the recipient',
  issue: 'Issue referral',
  updateTitle: 'Update this referral',
  updateHelp: 'An update is saved as a new version.',
  update: 'Save update',
  denied:
    "You or the recipient don't have current authority for this referral. Nothing was sent.",
} as const;

type Payload =
  | { mode: 'issue'; input: IssueReferralInput }
  | { mode: 'update'; input: UpdateReferralInput };

interface Draft {
  recipient_ref: string;
  purpose_code: string;
  minimum_summary: string;
}

const EMPTY: Draft = { recipient_ref: '', purpose_code: '', minimum_summary: '' };

function within(value: string, max: number): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max;
}

function referralCopy(error: ClinicalError): string | null {
  return error.kind === 'denied' ? REFERRAL_MESSAGES.denied : null;
}

export default function ReferralPage() {
  const M = REFERRAL_MESSAGES;
  const [params] = useSearchParams();
  const [learnerId, setLearnerId] = useState(params.get('learner_id') ?? '');
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [current, setCurrent] = useState<ReferralResult | null>(null);
  const [conflictLocked, setConflictLocked] = useState(false);
  const flow = useIntentFlow<Payload>(REFERRAL_DISPATCH_UNCONFIRMED_CODES);
  const issue = useIssueReferral();
  const update = useUpdateReferral();

  const mode: Payload['mode'] = current ? 'update' : 'issue';
  const busy = issue.isPending || update.isPending;
  const unreconciled =
    conflictLocked || (current !== null && isDispatchUnreconciled(current.dispatch_state));
  const draftOk =
    within(draft.recipient_ref, L.recipient_ref) &&
    within(draft.purpose_code, L.purpose_code) &&
    within(draft.minimum_summary, L.minimum_summary);
  const learnerOk = mode === 'update' || isUuid(learnerId);
  const canSubmit =
    draftOk && learnerOk && !busy && !flow.locked && !flow.releaseBlocked && !unreconciled;

  const send = (payload: Payload) => {
    const handlers = {
      onSuccess: (data: ReferralResult) => {
        flow.succeeded();
        setCurrent(data);
      },
      onError: (err: unknown) => {
        const classified = flow.failed(err, payload);
        // A 409 on update is treated as "dispatch unconfirmed": not repeatable until reconciled.
        if (
          payload.mode === 'update' &&
          (classified.kind === 'conflict' || classified.kind === 'refused')
        ) {
          setConflictLocked(true);
        }
      },
    };
    if (payload.mode === 'issue') issue.mutate(payload.input, handlers);
    else update.mutate(payload.input, handlers);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const content = { ...draft, intent_id: flow.intentId };
    if (current) {
      send({
        mode: 'update',
        input: { ...content, referral_id: current.id, base_version_no: current.version_no },
      });
    } else {
      send({ mode: 'issue', input: { ...content, learner_id: learnerId.trim() } });
    }
  };

  const set = (key: keyof Draft) => (e: { target: { value: string } }) =>
    setDraft((prev) => ({ ...prev, [key]: e.target.value }));
  const disabled = busy || flow.locked !== null || unreconciled;
  const locked = flow.locked;

  return (
    <Box component="main" sx={{ maxWidth: 720, marginInline: 'auto', paddingInline: 2, paddingBlock: 3 }}>
      <Typography variant="h4" component="h1" sx={{ marginBlockEnd: 2 }}>
        {M.title}
      </Typography>
      <Alert severity="info" data-testid="referral-minimum-data" sx={{ marginBlockEnd: 2 }}>
        {M.minimumData}
      </Alert>

      <OutcomeRegion>
        {current && <ReferralStatusCard result={current} />}
        {unreconciled && <DispatchUnreconciledNotice />}
        {flow.error && !(unreconciled && flow.error.kind !== 'not_confirmed') && (
          <ClinicalErrorNotice
            error={flow.error}
            copyFor={referralCopy}
            onRetrySame={locked ? () => send(locked) : undefined}
            retryDisabled={busy}
          />
        )}
      </OutcomeRegion>

      <Box component="form" noValidate onSubmit={onSubmit} aria-label={current ? M.updateTitle : M.title}>
        {current ? (
          <>
            <Typography variant="h6" component="h2">{M.updateTitle}</Typography>
            <Typography component="p">{M.updateHelp}</Typography>
          </>
        ) : (
          <TextField
            label={M.learnerLabel}
            value={learnerId}
            onChange={(e) => setLearnerId(e.target.value)}
            error={learnerId !== '' && !isUuid(learnerId)}
            helperText={learnerId !== '' && !isUuid(learnerId) ? M.learnerInvalid : ' '}
            disabled={disabled}
            required
            fullWidth
            margin="normal"
            inputProps={{ autoComplete: 'off' }}
          />
        )}
        <TextField
          label={M.recipientLabel}
          value={draft.recipient_ref}
          onChange={set('recipient_ref')}
          helperText={M.recipientHelp}
          disabled={disabled}
          required
          fullWidth
          margin="normal"
          inputProps={{ maxLength: L.recipient_ref, autoComplete: 'off' }}
        />
        <TextField
          label={M.purposeLabel}
          value={draft.purpose_code}
          onChange={set('purpose_code')}
          disabled={disabled}
          required
          fullWidth
          margin="normal"
          inputProps={{ maxLength: L.purpose_code, autoComplete: 'off' }}
        />
        <TextField
          label={M.summaryLabel}
          value={draft.minimum_summary}
          onChange={set('minimum_summary')}
          helperText={`${draft.minimum_summary.length}/${L.minimum_summary}`}
          disabled={disabled}
          required
          fullWidth
          multiline
          minRows={3}
          margin="normal"
          inputProps={{ maxLength: L.minimum_summary }}
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={!canSubmit}
          sx={{ minHeight: 48, marginBlockStart: 2 }}
        >
          {current ? M.update : M.issue}
        </Button>
      </Box>
    </Box>
  );
}
