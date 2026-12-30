/**
 * Deferral decision form (FR-009, FR-017, US-84.8). The decision names the
 * exact approved deferral policy version and an explicit effective interval:
 * there is no default duration and no pre-filled date. The protected reason
 * and its evidence reference are captured in their own section and are sent
 * only to the decision route (stored apart; never shown in ordinary status).
 * Academic, fee, access and return consequences are not typed here: they are
 * shown from the selected policy and, after recording, read back from the
 * backend's recorded consequences.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  daysBetween,
  isLocalDate,
  isUuid,
  recordDeferral,
  type PolicyVersion,
  type RecordedDeferral,
} from './progression-write-api';
import { DecisionDialogShell, NoticePreview } from './DecisionDialogShell';
import { PolicyVersionField } from './PolicyVersionField';
import { bodyConsequences, bodyNumber } from './PolicyVersionField.helpers';
import { ConsequenceList, RecordedConsequences } from './DeferralConsequenceViews';
import { useDecisionWrite } from './useDecisionWrite';
import { formatInstant } from './ProgressionStates.helpers';

interface Props {
  organizationId: string;
  open: boolean;
  onClose: () => void;
}

const REASON_MAX = 2000;

export function DeferralDecisionDialog({ organizationId, open, onClose }: Props) {
  const [learnerRef, setLearnerRef] = useState('');
  const [learnerUserId, setLearnerUserId] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [policy, setPolicy] = useState<PolicyVersion | null>(null);
  const [outcome, setOutcome] = useState<'APPROVED' | 'REFUSED' | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [requestedAt, setRequestedAt] = useState('');
  const [reasonText, setReasonText] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const write = useDecisionWrite<RecordedDeferral>((intentId) =>
    recordDeferral({
      organization_id: organizationId,
      intent_id: intentId,
      learner_ref: learnerRef.trim(),
      ...(learnerUserId.trim() ? { learner_user_id: learnerUserId.trim() } : {}),
      offering_id: offeringId.trim(),
      policy_version_id: policyId,
      outcome: outcome as 'APPROVED' | 'REFUSED',
      effective_from: from,
      effective_to: to,
      requested_at: new Date(requestedAt).toISOString(),
      reason_text: reasonText.trim(),
      ...(evidenceRef.trim() ? { evidence_ref: evidenceRef.trim() } : {}),
    }),
  );

  const maxDays = bodyNumber(policy, 'max_interval_days');
  const appealDays = bodyNumber(policy, 'appeal_window_days');

  function submit() {
    const found: Record<string, string> = {};
    if (!learnerRef.trim()) found.learnerRef = 'Enter the learner reference.';
    if (learnerUserId.trim() && !isUuid(learnerUserId)) found.learnerUserId = 'Enter a valid id or leave it empty.';
    if (!isUuid(offeringId)) found.offering = 'Enter the programme offering id.';
    if (!isUuid(policyId)) found.policy = 'Choose the approved deferral policy version.';
    if (!outcome) found.outcome = 'Choose approve or refuse.';
    if (!isLocalDate(from)) found.from = 'Enter the date the deferral starts.';
    if (!isLocalDate(to)) found.to = 'Enter the date the deferral ends. There is no default duration.';
    if (isLocalDate(from) && isLocalDate(to) && outcome === 'APPROVED') {
      const span = daysBetween(from, to);
      if (span <= 0) found.to = 'The end date must be after the start date.';
      else if (maxDays !== null && span > maxDays) found.to = `The approved policy allows at most ${maxDays} days.`;
    }
    if (!requestedAt || Number.isNaN(Date.parse(requestedAt))) found.requestedAt = 'Enter when the learner asked.';
    if (!reasonText.trim()) found.reason = 'The reason is required. It is stored as protected information.';
    setErrors(found);
    if (Object.keys(found).length === 0) write.send();
  }

  const d = write.disabled;
  const result = write.result;
  const consequences = bodyConsequences(policy);

  return (
    <DecisionDialogShell
      open={open}
      titleId="deferral-decision-dialog"
      title="Record deferral decision"
      description="Decide a learner's request to pause. The interval and consequences come from the approved programme policy; nothing is assumed."
      online={write.online}
      pending={write.pending}
      disabled={d}
      blocked={write.blocked}
      refusalMessage={write.refusalMessage}
      success={
        result && (
          <>
            Deferral {result.outcome === 'APPROVED' ? 'approved' : 'refused'}, version {result.version_no}
            {result.replayed ? ' (already recorded earlier)' : ''}. Notice {result.notice_ref}. Appeal
            open until {formatInstant(result.appeal_until)}.
            <RecordedConsequences organizationId={organizationId} deferralId={result.id} />
          </>
        )
      }
      submitLabel="Record deferral decision"
      onSubmit={submit}
      onClose={onClose}
      onReload={() => {
        write.reloadRecords();
        onClose();
      }}
    >
      <TextField required autoFocus label="Learner reference" value={learnerRef} disabled={d}
        onChange={(e) => setLearnerRef(e.target.value)} error={Boolean(errors.learnerRef)}
        helperText={errors.learnerRef} inputProps={{ maxLength: 128 }} />
      <TextField label="Learner account id (optional, for the conflict check)" value={learnerUserId}
        disabled={d} onChange={(e) => setLearnerUserId(e.target.value)}
        error={Boolean(errors.learnerUserId)}
        helperText={errors.learnerUserId ?? 'If given, you cannot decide on your own record.'}
        inputProps={{ maxLength: 36, autoComplete: 'off' }} />
      <TextField required label="Programme offering id" value={offeringId} disabled={d}
        onChange={(e) => setOfferingId(e.target.value)} error={Boolean(errors.offering)}
        helperText={errors.offering ?? 'The offering the learner is enrolled on.'}
        inputProps={{ maxLength: 36, autoComplete: 'off' }} />
      <PolicyVersionField organizationId={organizationId} policyKind="deferral"
        label="Deferral policy version" value={policyId} disabled={d} error={errors.policy}
        onChange={(id, p) => { setPolicyId(id); setPolicy(p); }} />
      <Box component="section" aria-label="Set by the approved policy"
        sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <Typography variant="subtitle2" component="h3">Set by the approved policy</Typography>
        <Typography variant="body2">
          Longest approved interval: {maxDays !== null ? `${maxDays} days` : 'shown once the policy is listed; the backend checks it'}
        </Typography>
        <Typography variant="body2">
          Appeal window: {appealDays !== null ? `${appealDays} days from the decision` : 'set by the policy'}
        </Typography>
        {consequences && <ConsequenceList title="Consequences this policy applies" values={consequences} />}
      </Box>
      <TextField select required label="Outcome" value={outcome} disabled={d}
        onChange={(e) => setOutcome(e.target.value as 'APPROVED' | 'REFUSED')}
        error={Boolean(errors.outcome)} helperText={errors.outcome}>
        <MenuItem value="APPROVED">Approve the deferral</MenuItem>
        <MenuItem value="REFUSED">Refuse the deferral</MenuItem>
      </TextField>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField required type="date" label="Effective from" value={from} disabled={d}
          onChange={(e) => setFrom(e.target.value)} error={Boolean(errors.from)}
          helperText={errors.from ?? 'School calendar date'} InputLabelProps={{ shrink: true }} />
        <TextField required type="date" label="Effective to" value={to} disabled={d}
          onChange={(e) => setTo(e.target.value)} error={Boolean(errors.to)}
          helperText={errors.to ?? 'No default duration'} InputLabelProps={{ shrink: true }} />
        <TextField required type="datetime-local" label="Requested at" value={requestedAt}
          disabled={d} onChange={(e) => setRequestedAt(e.target.value)}
          error={Boolean(errors.requestedAt)} helperText={errors.requestedAt ?? 'When the learner asked'}
          InputLabelProps={{ shrink: true }} />
      </Box>
      <Box component="fieldset" sx={{ border: 1, borderColor: 'warning.main', borderRadius: 1, p: 2, m: 0 }}>
        <Typography component="legend" variant="subtitle2" sx={{ px: 0.5 }}>
          Protected reason (stored separately)
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Only holders of the protected-reason permission can read this. Ordinary status shows the
          deferral state and dates only.
        </Typography>
        <TextField required fullWidth multiline minRows={3} label="Reason" value={reasonText}
          disabled={d} onChange={(e) => setReasonText(e.target.value.slice(0, REASON_MAX))}
          error={Boolean(errors.reason)} helperText={errors.reason ?? `${reasonText.length}/${REASON_MAX}`}
          inputProps={{ autoComplete: 'off' }} sx={{ mb: 2 }} />
        <TextField fullWidth label="Evidence reference (optional)" value={evidenceRef} disabled={d}
          onChange={(e) => setEvidenceRef(e.target.value)} inputProps={{ maxLength: 256, autoComplete: 'off' }}
          helperText="A reference to the supporting document, not the document itself." />
      </Box>
      {outcome && (
        <NoticePreview
          lines={[
            outcome === 'APPROVED'
              ? `Your request to pause your studies has been approved${from && to ? ` from ${from} to ${to}` : ''}.`
              : 'Your request to pause your studies has not been approved.',
            'The consequences for your studies, fees and access are set by the programme policy.',
            appealDays !== null
              ? `You may appeal within ${appealDays} days of this notice.`
              : 'You may appeal within the appeal window set by the policy.',
          ]}
        />
      )}
    </DecisionDialogShell>
  );
}
