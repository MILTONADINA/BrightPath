/**
 * One reasoned human decision for one learner: promote, repeat or graduate (FR-009,
 * FR-014, FR-015, FR-017). Nothing is pre-selected: the person chooses the kind and how it
 * applies, cites the policy version and evidence, gives a reason, the effective date, the
 * notice and the appeal route. Scores, attendance and fees never pick or block a choice.
 * Sent once per intent; a lost answer is retried online under the same intent (FR-006).
 */
import { useId, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import {
  PROGRESSION_APPLY_MODES,
  PROGRESSION_DECISION_KINDS,
  recordProgressionDecision,
  type ProgressionApplyMode,
  type ProgressionDecision,
  type ProgressionDecisionBody,
  type ProgressionDecisionKind,
  type ProgressionEvidenceComponent,
} from '@/lib/api/learner-membership/progression';
import { applyModeLabel, decisionKindLabel, decisionStatusLabel, NO_AUTOMATIC_DECISION_NOTICE } from '../progression-copy';
import { ProgressionEvidenceFields } from './ProgressionEvidenceFields';
import { ProgressionActionFailure, ProgressionUnsavedNotice } from './ProgressionStateViews';
import { TARGET_SX } from './ProgressionStateViews.helpers';
import {
  checkDate, checkEvidenceComponents, checkReason, checkRef, checkUuid, hasErrors, REASON_MAX, REF_HELP, UUID_HELP,
  type FieldErrors,
} from './progression-validation';
import { useProgressionAction } from './useProgressionRequest';

type Key = 'kind' | 'mode' | 'policy' | 'cohort' | 'date' | 'snapshot' | 'reason' | 'notice' | 'appeal';

interface DecisionFormProps {
  learnerId: string;
  sourceMembershipId: string;
  online: boolean;
  onRecorded: (decision: ProgressionDecision) => void;
  onReload: () => void;
}

export function ProgressionDecisionForm({ learnerId, sourceMembershipId, online, onRecorded, onReload }: DecisionFormProps) {
  const headingId = useId();
  const [kind, setKind] = useState<ProgressionDecisionKind | ''>('');
  const [mode, setMode] = useState<ProgressionApplyMode | ''>('');
  const [policy, setPolicy] = useState('');
  const [cohort, setCohort] = useState('');
  const [date, setDate] = useState('');
  const [snapshot, setSnapshot] = useState('');
  const [components, setComponents] = useState<ProgressionEvidenceComponent[]>([]);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [appeal, setAppeal] = useState('');
  const [errors, setErrors] = useState<FieldErrors<Key>>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const action = useProgressionAction(recordProgressionDecision, onRecorded);
  const frozen = action.locked || action.status === 'sending';

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (action.locked) {
      void action.retry();
      return;
    }
    const next: FieldErrors<Key> = {
      kind: kind === '' ? 'Choose what you decided.' : undefined,
      mode: mode === '' ? 'Choose when the decision applies.' : undefined,
      policy: checkUuid(policy),
      cohort: kind !== 'graduate' ? checkUuid(cohort) : undefined,
      date: checkDate(date),
      snapshot: checkRef(snapshot),
      reason: checkReason(reason),
      notice: checkRef(notice),
      appeal: checkRef(appeal),
    };
    const rows = checkEvidenceComponents(components);
    setErrors(next);
    setRowErrors(rows);
    if (hasErrors(next) || Object.keys(rows).length > 0 || kind === '' || mode === '') return;
    const body: ProgressionDecisionBody = {
      kind,
      learner_id: learnerId,
      source_membership_id: sourceMembershipId,
      policy_version_id: policy.trim(),
      evidence: {
        snapshot_ref: snapshot.trim(),
        components: components.map((c) => ({ key: c.key, state: c.state, version_ref: c.version_ref.trim() })),
      },
      reason: reason.trim(),
      effective_from: date,
      notice_ref: notice.trim(),
      appeal_ref: appeal.trim(),
      apply_mode: mode,
      ...(kind !== 'graduate' ? { target_cohort_id: cohort.trim() } : {}),
    };
    void action.submit(body);
  };

  if (action.status === 'succeeded' && action.result) {
    return (
      <Alert severity="success" role="status" data-state="success">
        Recorded: {decisionKindLabel(action.result.kind)}, {decisionStatusLabel(action.result.status)}.
        <Box sx={{ mt: 1 }}>
          <Button variant="outlined" color="inherit" onClick={action.reset} sx={TARGET_SX}>Record another decision</Button>
        </Box>
      </Alert>
    );
  }

  const text = (label: string, value: string, set: (v: string) => void, key: Key, help: string, max = 200) => (
    <TextField
      label={label}
      value={value}
      onChange={(event) => set(event.target.value)}
      required
      disabled={frozen}
      error={Boolean(errors[key])}
      helperText={errors[key] ?? help}
      slotProps={{ htmlInput: { maxLength: max, autoComplete: 'off', dir: 'auto' } }}
    />
  );

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby={headingId} sx={{ display: 'grid', gap: 2, maxWidth: 720 }}>
      <Typography id={headingId} variant="h6" component="h2">Record a decision</Typography>
      <Alert severity="info" role="note" data-notice="no-automatic-decision">{NO_AUTOMATIC_DECISION_NOTICE}</Alert>
      <ProgressionUnsavedNotice />
      <FormControl component="fieldset" required error={Boolean(errors.kind)} disabled={frozen}>
        <FormLabel component="legend">Decision</FormLabel>
        <RadioGroup value={kind} onChange={(event) => setKind(event.target.value as ProgressionDecisionKind)}>
          {PROGRESSION_DECISION_KINDS.map((value) => (
            <FormControlLabel key={value} value={value} control={<Radio />} label={decisionKindLabel(value)} />
          ))}
        </RadioGroup>
        {errors.kind ? <FormHelperText role="alert">{errors.kind}</FormHelperText> : null}
      </FormControl>
      {kind === 'graduate' ? (
        <Typography variant="body2">
          A graduation is recorded on its own. It does not depend on fees or library items, and it
          does not add the learner to any alumni list or mailing.
        </Typography>
      ) : null}
      {text('Policy version reference', policy, setPolicy, 'policy', `The approved progression policy version in force. ${UUID_HELP}`, 36)}
      {kind !== 'graduate'
        ? text('Next class or group reference', cohort, setCohort, 'cohort', `The published class or group the learner moves to. ${UUID_HELP}`, 36)
        : null}
      <TextField
        label="Takes effect on"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        required
        disabled={frozen}
        error={Boolean(errors.date)}
        helperText={errors.date ?? 'The school-calendar date the new membership starts.'}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <ProgressionEvidenceFields
        snapshotRef={snapshot}
        onSnapshotRef={setSnapshot}
        snapshotError={errors.snapshot}
        components={components}
        onComponents={setComponents}
        rowErrors={rowErrors}
        disabled={frozen}
      />
      {text('Reason', reason, setReason, 'reason', 'Visible only to the person who decides, the reviewer and staff allowed to read reasons.', REASON_MAX)}
      {text('Notice reference', notice, setNotice, 'notice', `Where the notice to the learner and family is recorded. ${REF_HELP}`)}
      {text('Appeal route reference', appeal, setAppeal, 'appeal', `How this decision can be appealed. ${REF_HELP}`)}
      <FormControl component="fieldset" required error={Boolean(errors.mode)} disabled={frozen}>
        <FormLabel component="legend">When it applies</FormLabel>
        <RadioGroup value={mode} onChange={(event) => setMode(event.target.value as ProgressionApplyMode)}>
          {PROGRESSION_APPLY_MODES.map((value) => (
            <FormControlLabel key={value} value={value} control={<Radio />} label={applyModeLabel(value)} />
          ))}
        </RadioGroup>
        {errors.mode ? <FormHelperText role="alert">{errors.mode}</FormHelperText> : null}
      </FormControl>
      <ProgressionActionFailure action={action} onReload={onReload} />
      <Box>
        <Button type="submit" variant="contained" disabled={!online || action.status === 'sending'} sx={TARGET_SX}>
          {action.status === 'sending' ? 'Sending…' : action.locked ? 'Retry the same request' : 'Record decision'}
        </Button>
        {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
      </Box>
    </Box>
  );
}
