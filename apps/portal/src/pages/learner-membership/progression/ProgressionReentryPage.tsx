/**
 * Re-entry after withdrawal or graduation (FR-016; US-22.4). Creates one new membership
 * that references the earlier one; the earlier membership is never reopened or edited. The
 * result is shown per revalidation check (identity, school, period, capacity, one current
 * membership, conflict of interest, relationships). A refusal names its check and reason.
 */
import { useId, useState, type FormEvent } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Link from '@mui/material/Link';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  PROGRESSION_UUID_PATTERN,
  getLearnerProgressionHistory,
  recordProgressionReentry,
  type ProgressionReentryBody,
} from '@/lib/api/learner-membership/progression';
import { closedReasonLabel, formatSchoolDate, PROGRESSION_ROUTES, RELATIONSHIPS_NOT_COPIED_NOTICE } from '../progression-copy';
import { reentryChecksPassed, reentryChecksRefused, type ReentryCheckView } from './reentry-revalidation';
import {
  ProgressionActionFailure,
  ProgressionEmpty,
  ProgressionFailureView,
  ProgressionLoading,
  ProgressionOfflineBanner,
  ProgressionUnsavedNotice,
} from './ProgressionStateViews';
import { TARGET_SX, WRAP_SX } from './ProgressionStateViews.helpers';
import { checkDate, checkReason, checkRef, checkUuid, hasErrors, REASON_MAX, REF_HELP, UUID_HELP, type FieldErrors } from './progression-validation';
import { useProgressionAction, useProgressionLoad } from './useProgressionRequest';

const PRIOR_REASONS = new Set(['withdrawn', 'graduated']);
/** Refusal kinds that come from a revalidation answer, not from transport. */
const REFUSAL_KINDS = new Set(['conflict', 'unprocessable', 'not_found']);
type Key = 'prior' | 'policy' | 'cohort' | 'date' | 'reason' | 'notice';

function ReentryChecks({ checks, title }: { checks: ReentryCheckView[]; title: string }) {
  return (
    <Box component="section" aria-labelledby="reentry-checks-heading" sx={{ my: 2 }}>
      <Typography id="reentry-checks-heading" variant="h6" component="h2">{title}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
        {checks.map((check) => (
          <Box component="li" key={check.key} data-check={check.key} data-status={check.status}
            sx={{ borderLeft: 4, borderColor: check.status === 'refused' ? 'error.main' : check.status === 'passed' ? 'success.main' : 'grey.500', pl: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>{check.label}: {check.statusText}</Typography>
            <Typography variant="body2" sx={WRAP_SX}>{check.detail}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

export function ProgressionReentryPage() {
  const { learnerId = '' } = useParams<{ learnerId: string }>();
  const online = useOnlineStatus();
  const headingId = useId();
  const history = useProgressionLoad(`reentry|${learnerId}`, () =>
    PROGRESSION_UUID_PATTERN.test(learnerId)
      ? getLearnerProgressionHistory(learnerId, { limit: 1 })
      : Promise.reject({ response: { status: 404, data: null } }),
  );
  const [prior, setPrior] = useState('');
  const [policy, setPolicy] = useState('');
  const [cohort, setCohort] = useState('');
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<FieldErrors<Key>>({});
  const action = useProgressionAction(recordProgressionReentry);
  const frozen = action.locked || action.status === 'sending';
  const priors = history.data?.memberships.filter((m) => m.status !== 'active' && PRIOR_REASONS.has(m.closed_reason ?? '')) ?? [];

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (action.locked) return void action.retry();
    const next: FieldErrors<Key> = {
      prior: prior ? undefined : 'Choose the earlier membership.',
      policy: checkUuid(policy), cohort: checkUuid(cohort), date: checkDate(date),
      reason: checkReason(reason), notice: checkRef(notice),
    };
    setErrors(next);
    if (hasErrors(next)) return;
    const body: ProgressionReentryBody = {
      learner_id: learnerId, prior_membership_id: prior, policy_version_id: policy.trim(), target_cohort_id: cohort.trim(),
      effective_from: date, reason: reason.trim(), notice_ref: notice.trim(),
    };
    void action.submit(body);
  };

  const field = (label: string, value: string, set: (v: string) => void, key: Key, help: string, max: number) => (
    <TextField label={label} value={value} onChange={(e) => set(e.target.value)} required disabled={frozen}
      error={Boolean(errors[key])} helperText={errors[key] ?? help}
      slotProps={{ htmlInput: { maxLength: max, autoComplete: 'off', dir: 'auto' } }} />
  );
  const refused = action.failure && !action.locked && REFUSAL_KINDS.has(action.failure.kind) ? action.failure : null;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" id={headingId}>Re-entry</Typography>
      <Link component={RouterLink} to={PROGRESSION_ROUTES.learner(learnerId)}>Back to the learner's progression</Link>
      <Box sx={{ mt: 2 }}><ProgressionOfflineBanner online={online} /></Box>
      {history.status === 'loading' ? <ProgressionLoading label="Loading earlier memberships…" /> : null}
      {history.status === 'failed' ? <ProgressionFailureView failure={history.failure} onRetry={history.reload} /> : null}

      {action.status === 'succeeded' && action.result ? (
        <>
          <Alert severity="success" role="status" data-state="success" sx={{ my: 2 }}>
            New membership started on {formatSchoolDate(action.result.effective_from)}. Reference {action.result.effect_id}.
            The earlier membership {action.result.prior_membership_id} is kept as it was.
          </Alert>
          <ReentryChecks title="Revalidation results" checks={reentryChecksPassed()} />
        </>
      ) : null}

      {history.status === 'ready' && action.status !== 'succeeded' && priors.length === 0 ? (
        <ProgressionEmpty title="No earlier membership to re-enter from">
          Re-entry needs an earlier membership that ended by withdrawal or graduation.
        </ProgressionEmpty>
      ) : null}

      {history.status === 'ready' && action.status !== 'succeeded' && priors.length > 0 ? (
        <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby={headingId} sx={{ display: 'grid', gap: 2, maxWidth: 720 }}>
          <Typography variant="body2">
            Re-entry starts a new membership. Identity, school, period, capacity and relationships are checked again.
            {' '}{RELATIONSHIPS_NOT_COPIED_NOTICE}
          </Typography>
          <ProgressionUnsavedNotice />
          {history.data && !history.data.memberships_complete ? (
            <Typography variant="body2" role="status">Some earlier memberships may not be listed. Reload if the one you need is missing.</Typography>
          ) : null}
          <FormControl component="fieldset" required error={Boolean(errors.prior)} disabled={frozen}>
            <FormLabel component="legend">Earlier membership</FormLabel>
            <RadioGroup value={prior} onChange={(e) => setPrior(e.target.value)}>
              {priors.map((m) => (
                <FormControlLabel key={m.id} value={m.id} control={<Radio />}
                  label={`Ended by ${closedReasonLabel(m.closed_reason)}${m.effective_to ? ` on ${formatSchoolDate(m.effective_to)}` : ''}. Reference ${m.id}`} />
              ))}
            </RadioGroup>
            {errors.prior ? <FormHelperText role="alert">{errors.prior}</FormHelperText> : null}
          </FormControl>
          {field('Policy version reference', policy, setPolicy, 'policy', `The approved policy version in force. ${UUID_HELP}`, 36)}
          {field('Class or group reference', cohort, setCohort, 'cohort', `The published class or group to join. ${UUID_HELP}`, 36)}
          <TextField label="Starts on" type="date" value={date} onChange={(e) => setDate(e.target.value)} required disabled={frozen}
            error={Boolean(errors.date)} helperText={errors.date ?? 'The school-calendar date the new membership starts.'}
            slotProps={{ inputLabel: { shrink: true } }} />
          {field('Reason', reason, setReason, 'reason', 'Visible only to the people who decide and review.', REASON_MAX)}
          {field('Notice reference', notice, setNotice, 'notice', `Where the notice is recorded. ${REF_HELP}`, 200)}
          {refused ? (
            <>
              <Alert severity="warning" role="alert" data-state="refused">
                Re-entry refused: {refused.detail}
                {refused.requestId ? <Box component="span" sx={{ display: 'block', mt: 1 }}>Request ID: {refused.requestId}</Box> : null}
              </Alert>
              <ReentryChecks title="Revalidation results" checks={reentryChecksRefused(refused)} />
            </>
          ) : (
            <ProgressionActionFailure action={action} onReload={history.reload} />
          )}
          <Box>
            <Button type="submit" variant="contained" disabled={!online || action.status === 'sending'} sx={TARGET_SX}>
              {action.status === 'sending' ? 'Sending…' : action.locked ? 'Retry the same request' : 'Record re-entry'}
            </Button>
            {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}

export default ProgressionReentryPage;
