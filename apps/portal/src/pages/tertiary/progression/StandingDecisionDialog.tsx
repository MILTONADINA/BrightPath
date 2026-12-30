/**
 * Standing / probation decision form, and the separate discontinuation form
 * (FR-008, US-84.7). A decision is only ever recorded against a selected,
 * approved standing rule version with its calculated evidence and a reason;
 * there is no GPA-only shortcut and no threshold in this screen. The
 * discontinuation mode posts to its own route and is opened only for a holder
 * of tertiary.progression.discontinue. A correction names the decision it
 * supersedes; history is never edited.
 */
import { useState } from 'react';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { ProgressionDecision } from './progression-api';
import {
  isUuid,
  recordDiscontinuation,
  recordStandingDecision,
  type PolicyVersion,
  type ProgressionKind,
  type RecordedProgressionDecision,
} from './progression-write-api';
import { DecisionDialogShell, NoticePreview } from './DecisionDialogShell';
import { PolicyVersionField } from './PolicyVersionField';
import { bodyNumber, bodyString, ruleOutcomes } from './PolicyVersionField.helpers';
import { StandingRuleSummary } from './standing-decision-copy';
import { standingNoticeLines } from './standing-decision-copy.helpers';
import { useDecisionWrite } from './useDecisionWrite';
import { formatInstant } from './ProgressionStates.helpers';

export type StandingMode = 'decide' | 'discontinue';

interface Props {
  organizationId: string;
  mode: StandingMode;
  open: boolean;
  /** Present when correcting: the latest decision this one supersedes. */
  correcting: ProgressionDecision | null;
  onClose: () => void;
}

const REASON_MAX = 2000;

export function StandingDecisionDialog({ organizationId, mode, open, correcting, onClose }: Props) {
  const fixedKind: ProgressionKind | null =
    mode === 'discontinue' ? 'DISCONTINUATION' : ((correcting?.kind as ProgressionKind) ?? null);
  const [learnerRef, setLearnerRef] = useState(correcting?.learner_ref ?? '');
  const [learnerUserId, setLearnerUserId] = useState('');
  const [kind, setKind] = useState<ProgressionKind | ''>(fixedKind ?? '');
  const [ruleId, setRuleId] = useState('');
  const [rule, setRule] = useState<PolicyVersion | null>(null);
  const [outcome, setOutcome] = useState('');
  const [calcVersion, setCalcVersion] = useState('');
  const [value, setValue] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const write = useDecisionWrite<RecordedProgressionDecision>((intentId) => {
    const body = {
      organization_id: organizationId,
      intent_id: intentId,
      learner_ref: learnerRef.trim(),
      ...(learnerUserId.trim() ? { learner_user_id: learnerUserId.trim() } : {}),
      kind: kind as ProgressionKind,
      outcome_code: outcome.trim(),
      rule_version_id: ruleId,
      evidence: {
        calculation_version: calcVersion.trim(),
        calculated_value: value.trim(),
        source_ref: sourceRef.trim(),
      },
      reason: reason.trim(),
      ...(correcting ? { supersedes_id: correcting.id } : {}),
    };
    return mode === 'discontinue' ? recordDiscontinuation(body) : recordStandingDecision(body);
  });

  const outcomes = kind ? ruleOutcomes(rule, kind) : null;

  function chooseRule(id: string, policy: PolicyVersion | null) {
    setRuleId(id);
    setRule(policy);
    setOutcome('');
    const version = bodyString(policy, 'calculation_version');
    if (version) setCalcVersion(version);
  }

  function submit() {
    const found: Record<string, string> = {};
    if (!learnerRef.trim()) found.learnerRef = 'Enter the learner reference.';
    if (learnerUserId.trim() && !isUuid(learnerUserId)) found.learnerUserId = 'Enter a valid id or leave it empty.';
    if (!kind) found.kind = 'Choose the kind of decision.';
    if (!isUuid(ruleId)) found.rule = 'Choose the approved standing rule version. No decision is possible without it.';
    if (!outcome.trim()) found.outcome = 'Choose an outcome defined by the rule.';
    if (!calcVersion.trim()) found.calcVersion = 'Enter the calculation version the rule names.';
    if (!value.trim()) found.value = 'Enter the calculated value.';
    if (!sourceRef.trim()) found.sourceRef = 'Enter where the calculation came from.';
    if (!reason.trim()) found.reason = 'A reason is required.';
    setErrors(found);
    if (Object.keys(found).length === 0) write.send();
  }

  const title =
    mode === 'discontinue'
      ? correcting ? 'Correct discontinuation decision' : 'Record discontinuation decision'
      : correcting ? 'Correct standing decision' : 'Record standing or probation decision';
  const result = write.result;
  const d = write.disabled;

  return (
    <DecisionDialogShell
      open={open}
      titleId={`standing-dialog-${mode}`}
      title={title}
      description={
        mode === 'discontinue'
          ? 'Discontinuation is its own decision under its own authority. It is never a side effect of a grade average or another decision.'
          : 'A grade average alone never creates probation, reduced load or discontinuation. Choose the approved rule, give the calculated evidence and a reason.'
      }
      online={write.online}
      pending={write.pending}
      disabled={d}
      blocked={write.blocked}
      refusalMessage={write.refusalMessage}
      success={
        result && (
          <>
            Version {result.version_no} recorded{result.replayed ? ' (already recorded earlier)' : ''}.
            Notice {result.notice_ref}. Appeal open until {formatInstant(result.appeal_until)}.
            {result.support_start &&
              ` Support interval ${result.support_start} to ${result.support_end ?? 'not set'}.`}
          </>
        )
      }
      submitLabel={mode === 'discontinue' ? 'Record discontinuation' : 'Record decision'}
      onSubmit={submit}
      onClose={onClose}
      onReload={() => {
        write.reloadRecords();
        onClose();
      }}
    >
      {correcting && (
        <Typography variant="body2">
          Correcting version {correcting.version_no} for learner {correcting.learner_ref}. The
          earlier version stays in the history as superseded.
        </Typography>
      )}
      <TextField
        required
        autoFocus
        label="Learner reference"
        value={learnerRef}
        disabled={d || correcting !== null}
        onChange={(e) => setLearnerRef(e.target.value)}
        error={Boolean(errors.learnerRef)}
        helperText={errors.learnerRef}
        inputProps={{ maxLength: 128 }}
      />
      <TextField
        label="Learner account id (optional, for the conflict check)"
        value={learnerUserId}
        disabled={d}
        onChange={(e) => setLearnerUserId(e.target.value)}
        error={Boolean(errors.learnerUserId)}
        helperText={errors.learnerUserId ?? 'If given, you cannot decide on your own record.'}
        inputProps={{ maxLength: 36, autoComplete: 'off' }}
      />
      {fixedKind ? (
        <Typography variant="body2">
          Decision kind: {fixedKind === 'DISCONTINUATION' ? 'Discontinuation' : fixedKind === 'PROBATION' ? 'Probation' : 'Standing'}
        </Typography>
      ) : (
        <TextField
          select
          required
          label="Decision kind"
          value={kind}
          disabled={d}
          onChange={(e) => {
            setKind(e.target.value as ProgressionKind);
            setOutcome('');
          }}
          error={Boolean(errors.kind)}
          helperText={errors.kind}
        >
          <MenuItem value="STANDING">Standing</MenuItem>
          <MenuItem value="PROBATION">Probation</MenuItem>
        </TextField>
      )}
      <PolicyVersionField
        organizationId={organizationId}
        policyKind="standing"
        label="Standing rule version"
        value={ruleId}
        onChange={chooseRule}
        disabled={d}
        error={errors.rule}
      />
      <StandingRuleSummary
        calculationVersion={bodyString(rule, 'calculation_version')}
        supportDays={bodyNumber(rule, 'support_interval_days')}
        appealDays={bodyNumber(rule, 'appeal_window_days')}
        kind={kind}
      />
      {outcomes && outcomes.length > 0 ? (
        <TextField
          select
          required
          label="Outcome"
          value={outcome}
          disabled={d}
          onChange={(e) => setOutcome(e.target.value)}
          error={Boolean(errors.outcome)}
          helperText={errors.outcome ?? 'Outcomes the selected rule defines for this kind.'}
        >
          {outcomes.map((o) => (
            <MenuItem key={o} value={o}>
              {o}
            </MenuItem>
          ))}
        </TextField>
      ) : (
        <TextField
          required
          label="Outcome code"
          value={outcome}
          disabled={d}
          onChange={(e) => setOutcome(e.target.value)}
          error={Boolean(errors.outcome)}
          helperText={errors.outcome ?? 'Must be an outcome the approved rule defines; the backend checks it.'}
          inputProps={{ maxLength: 64 }}
        />
      )}
      <TextField
        required
        label="Calculation version"
        value={calcVersion}
        disabled={d || bodyString(rule, 'calculation_version') !== null}
        onChange={(e) => setCalcVersion(e.target.value)}
        error={Boolean(errors.calcVersion)}
        helperText={errors.calcVersion ?? 'Taken from the selected rule when it is listed.'}
        inputProps={{ maxLength: 200 }}
      />
      <TextField
        required
        label="Calculated value"
        value={value}
        disabled={d}
        onChange={(e) => setValue(e.target.value)}
        error={Boolean(errors.value)}
        helperText={errors.value ?? 'The value the rule calculation produced, as recorded.'}
        inputProps={{ maxLength: 64 }}
      />
      <TextField
        required
        label="Evidence source reference"
        value={sourceRef}
        disabled={d}
        onChange={(e) => setSourceRef(e.target.value)}
        error={Boolean(errors.sourceRef)}
        helperText={errors.sourceRef ?? 'For example the results batch or transcript extract reference.'}
        inputProps={{ maxLength: 256 }}
      />
      <TextField
        required
        multiline
        minRows={3}
        label="Reason"
        value={reason}
        disabled={d}
        onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
        error={Boolean(errors.reason)}
        helperText={errors.reason ?? `${reason.length}/${REASON_MAX}`}
      />
      <Typography variant="body2" color="text.secondary">
        Decision-maker: you, as the signed-in account. The backend records your identity and
        refuses the decision if you lack the current authority.
      </Typography>
      {kind && outcome.trim() && (
        <NoticePreview
          lines={standingNoticeLines(kind, outcome.trim(), reason.trim(), bodyNumber(rule, 'appeal_window_days'))}
        />
      )}
    </DecisionDialogShell>
  );
}
