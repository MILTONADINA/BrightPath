/**
 * US-92.6: record a reasoned outcome (completed, incomplete, suspended or
 * terminated) with evidence references, bound to `base_version` and an
 * operation identity. Nothing is inferred from the end date: when it passes
 * the screen only prompts a decision. Completion is accepted by the server
 * only when the approved assessment rule is met; no default grade exists.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import {
  PLACEMENT_OUTCOME_KINDS,
  type AssessmentComponentOutcome,
  type OutcomeEvidenceRef,
  type PlacementOutcomeKind,
  type PlacementOutcomeRecord,
  type PlacementRecord,
} from '@/lib/api/tvet/placement-detail';
import { useOperationIntent, useRecordPlacementOutcome } from '@/hooks/useTvet/placementDetail';
import { END_DATE_PASSED_COPY, OUTCOME_LABEL, STATUS_LABEL } from './placementCopy';
import { classifyPlacementError, type PlacementError } from './placementErrors';
import { endDatePassed, outcomeBlockReason, outcomeKindAllowed } from './placementGuards';
import { RefusalAlert } from './PlacementStateViews';

/** The DTO allows at most 50 evidence references. */
const MAX_REFS = 50;

export interface OutcomePanelProps {
  placement: PlacementRecord;
  today: string;
  assessmentOutcomes: AssessmentComponentOutcome[];
  onRecorded: (outcome: PlacementOutcomeRecord) => void;
  onReload: () => void;
}

const refKey = (r: OutcomeEvidenceRef) => `${r.kind}:${r.id}`;

export function OutcomePanel({ placement, today, assessmentOutcomes, onRecorded, onReload }: OutcomePanelProps) {
  const record = useRecordPlacementOutcome(placement.id);
  const intent = useOperationIntent();
  const [kind, setKind] = useState<PlacementOutcomeKind | ''>('');
  const [reason, setReason] = useState('');
  const [refs, setRefs] = useState<OutcomeEvidenceRef[]>([]);
  const [error, setError] = useState<PlacementError | null>(null);
  const blocked = outcomeBlockReason(placement);
  const logs = (placement.attachment_logbooks ?? []).slice(0, MAX_REFS);

  const toggle = (ref: OutcomeEvidenceRef) =>
    setRefs((prev) =>
      prev.some((r) => refKey(r) === refKey(ref))
        ? prev.filter((r) => refKey(r) !== refKey(ref))
        : prev.length < MAX_REFS ? [...prev, ref] : prev,
    );

  const missing: string[] = [];
  if (kind === '') missing.push('Choose an outcome.');
  if (reason.trim() === '') missing.push('Give a reason.');
  if (kind === 'completed' && refs.length === 0) missing.push('Completion needs at least one evidence reference.');
  const submitReason = blocked ?? (missing.length ? missing.join(' ') : null);

  const submit = async () => {
    if (submitReason || kind === '') return;
    setError(null);
    try {
      const outcome = await record.mutateAsync({
        intent_id: intent.intent,
        base_version: placement.placement_version as number,
        outcome_kind: kind,
        reason: reason.trim(),
        evidence_refs: refs,
      });
      intent.renew();
      onRecorded(outcome);
      setKind('');
      setReason('');
      setRefs([]);
    } catch (err) {
      const typed = classifyPlacementError(err);
      setError(typed);
      if (!typed.retrySameIntent) intent.renew();
    }
  };

  return (
    <Box component="section" aria-labelledby="placement-outcome-heading" sx={{ mt: 4 }}>
      <Typography id="placement-outcome-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Outcome
      </Typography>
      {endDatePassed(placement.end_date, today) && !blocked && (
        <Alert severity="info" sx={{ mb: 2 }}>{END_DATE_PASSED_COPY}</Alert>
      )}
      {error && <RefusalAlert error={error} onReload={() => { setError(null); onReload(); }} onRetry={() => void submit()} />}
      <FormLabel id="outcome-kind-label">Decision</FormLabel>
      <RadioGroup aria-labelledby="outcome-kind-label" value={kind} onChange={(e) => setKind(e.target.value as PlacementOutcomeKind)}>
        {PLACEMENT_OUTCOME_KINDS.map((k) => {
          const allowed = !blocked && outcomeKindAllowed(placement.status, k);
          return (
            <Box key={k}>
              <FormControlLabel value={k} control={<Radio />} label={OUTCOME_LABEL[k]} disabled={!allowed} sx={{ minHeight: 48 }} />
              {!blocked && !allowed && (
                <Typography variant="caption" color="text.secondary" sx={{ ml: 4, display: 'block' }}>
                  Not available from a {STATUS_LABEL[placement.status ?? ''] ?? placement.status} placement.
                </Typography>
              )}
            </Box>
          );
        })}
      </RadioGroup>
      <TextField
        label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        required
        fullWidth
        multiline
        minRows={3}
        disabled={!!blocked}
        inputProps={{ maxLength: 2000 }}
        helperText={`${reason.length}/2000`}
        sx={{ my: 2 }}
      />
      <FormLabel id="outcome-evidence-label">Evidence this decision rests on</FormLabel>
      {logs.length === 0 && assessmentOutcomes.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No log entries or assessment outcomes are available to cite.</Typography>
      ) : (
        <Box role="group" aria-labelledby="outcome-evidence-label" sx={{ display: 'flex', flexDirection: 'column' }}>
          {logs.map((l) => (
            <FormControlLabel
              key={l.id}
              disabled={!!blocked}
              control={<Checkbox checked={refs.some((r) => r.id === l.id && r.kind === 'log_entry')} onChange={() => toggle({ kind: 'log_entry', id: l.id })} />}
              label={`Log entry ${l.entry_date.slice(0, 10)}${l.week_number ? ` (week ${l.week_number})` : ''}`}
              sx={{ minHeight: 48 }}
            />
          ))}
          {assessmentOutcomes.map((a) => (
            <FormControlLabel
              key={a.id}
              disabled={!!blocked}
              control={<Checkbox checked={refs.some((r) => r.id === a.id && r.kind === 'assessment_component')} onChange={() => toggle({ kind: 'assessment_component', id: a.id })} />}
              label={`Assessment ${a.component_key} by ${a.role}: ${a.outcome}`}
              sx={{ minHeight: 48 }}
            />
          ))}
        </Box>
      )}
      <Typography variant="body2" color="text.secondary" sx={{ my: 2 }}>
        This decision is recorded once and can be appealed after it is published. It is never changed in place.
      </Typography>
      <Button
        variant="contained"
        onClick={() => void submit()}
        disabled={submitReason !== null || record.isPending}
        aria-describedby={submitReason ? 'outcome-submit-reason' : undefined}
        sx={{ minHeight: 48 }}
      >
        Record outcome
      </Button>
      {submitReason && (
        <Typography id="outcome-submit-reason" variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {submitReason}
        </Typography>
      )}
    </Box>
  );
}
