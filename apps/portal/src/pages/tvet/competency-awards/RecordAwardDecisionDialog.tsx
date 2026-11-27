/**
 * Record an award decision (FR-013). Only an explicit human action records a
 * decision, under the exact rule version in force, with a reason and the base
 * decision the authority saw. The evidence set is the server's own evaluation
 * (the client cannot supply or replace it). A correction or withdrawal appends
 * a superseding record. A lost response is retried with the same intent_id,
 * so a retry never records a second decision. Certificate issuance is out of
 * scope: nothing here issues a document.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRecordCompetencyAwardDecision } from '@/hooks/useTvet/competencyAwards';
import {
  COMPETENCY_AWARD_DECISIONS,
  newCompetencyIntentId,
  type CompetencyAwardDecision,
  type CompetencyAwardDecisionKind,
  type CompetencyAwardEligibility,
} from '../competency-attempts/competency-contract';
import {
  COMPETENCY_OFFLINE_COPY,
  DECISION_LABELS,
  describeCompetencyRefusal,
  shortRef,
  useCompetencyOnline,
  type CompetencyRefusal,
} from '../competency-attempts/competency-copy';

export interface RecordAwardDecisionDialogProps {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  studentId: string;
  programId: string;
  /** Only an evaluated rule (eligible / not_eligible) can carry a decision. */
  eligibility: Exclude<CompetencyAwardEligibility, { result: 'no_rule' }>;
  /** Newest decision id, or null for the first decision. */
  baseDecisionId: string | null;
  /** False when the history read is unavailable: the base may be unknown. */
  historyKnown: boolean;
  onRecorded: (decision: CompetencyAwardDecision) => void;
  /** Conflict recovery: reload eligibility and history. */
  onReload: () => void;
}

function allowed(kind: CompetencyAwardDecisionKind, eligible: boolean, hasBase: boolean): boolean {
  if (kind === 'award') return eligible;
  if (kind === 'withdraw' || kind === 'correct') return hasBase;
  return true;
}

export function RecordAwardDecisionDialog({
  open,
  onClose,
  organizationId,
  studentId,
  programId,
  eligibility,
  baseDecisionId,
  historyKnown,
  onRecorded,
  onReload,
}: RecordAwardDecisionDialogProps) {
  const online = useCompetencyOnline();
  const mutation = useRecordCompetencyAwardDecision();
  const [decision, setDecision] = useState<CompetencyAwardDecisionKind | ''>('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [intentId, setIntentId] = useState(newCompetencyIntentId);
  const [refusal, setRefusal] = useState<CompetencyRefusal | null>(null);
  const [recorded, setRecorded] = useState<CompetencyAwardDecision | null>(null);

  const eligible = eligibility.result === 'eligible';
  const hasBase = baseDecisionId !== null || !historyKnown;
  const reasonMissing = reason.trim() === '';

  const close = () => {
    setDecision('');
    setReason('');
    setTouched(false);
    setIntentId(newCompetencyIntentId());
    setRefusal(null);
    setRecorded(null);
    onClose();
  };

  const edit = () => {
    // A changed payload is a new intent; an unchanged retry keeps the old one.
    setIntentId(newCompetencyIntentId());
    setRefusal(null);
  };

  const submit = async () => {
    setTouched(true);
    if (!online || decision === '' || reasonMissing || mutation.isPending) return;
    setRefusal(null);
    try {
      const row = await mutation.mutateAsync({
        organizationId,
        studentId,
        programId,
        ruleVersionId: eligibility.ruleVersionId,
        decision,
        reason: reason.trim(),
        baseDecisionId,
        intentId,
      });
      setRecorded(row);
      onRecorded(row);
    } catch (error) {
      setRefusal(describeCompetencyRefusal(error));
    }
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="award-decision-title">
      <DialogTitle id="award-decision-title">Record award decision</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2">
            Rule version: {shortRef(eligibility.ruleVersionId)}. Evidence set: {eligibility.evidenceOutcomeIds.length}{' '}
            component outcomes, as evaluated by the server under this rule.
          </Typography>
          <Typography variant="body2">
            Base decision: {baseDecisionId ? shortRef(baseDecisionId) : historyKnown ? 'none (first decision)' : 'unknown'}
          </Typography>
          {!historyKnown && (
            <Alert severity="info">
              The decision history could not be loaded. If a decision already exists, the server will ask you to reload.
            </Alert>
          )}
          <TextField
            select
            label="Decision"
            value={decision}
            disabled={recorded !== null}
            error={touched && decision === ''}
            helperText={touched && decision === '' ? 'Choose a decision.' : ' '}
            onChange={(e) => {
              setDecision(e.target.value as CompetencyAwardDecisionKind);
              edit();
            }}
          >
            {COMPETENCY_AWARD_DECISIONS.map((kind) => (
              <MenuItem key={kind} value={kind} disabled={!allowed(kind, eligible, hasBase)}>
                {DECISION_LABELS[kind]}
                {kind === 'award' && !eligible ? ' (not eligible under the rule)' : ''}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Reason"
            required
            multiline
            minRows={3}
            value={reason}
            disabled={recorded !== null}
            inputProps={{ maxLength: 2000 }}
            error={touched && reasonMissing}
            helperText={touched && reasonMissing ? 'A decision needs a reason.' : 'Recorded with the decision.'}
            onChange={(e) => {
              setReason(e.target.value);
              edit();
            }}
          />
          <Typography variant="body2" color="text.secondary">
            A decision is permanent. A correction or withdrawal adds a new record that supersedes this one. No certificate
            is issued here.
          </Typography>
          {!online && <Alert severity="warning">{COMPETENCY_OFFLINE_COPY}</Alert>}
          {refusal && (
            <Alert
              severity={refusal.kind === 'denied' ? 'error' : 'warning'}
              role="alert"
              action={
                refusal.kind === 'conflict' ? (
                  <Button
                    onClick={() => {
                      onReload();
                      close();
                    }}
                  >
                    Reload
                  </Button>
                ) : undefined
              }
            >
              {refusal.message}
            </Alert>
          )}
          {recorded && (
            <Alert severity="success" role="status">
              {DECISION_LABELS[recorded.decision] ?? recorded.decision} decision recorded (record {shortRef(recorded.id)}).
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{recorded ? 'Close' : 'Cancel'}</Button>
        {!recorded && (
          <Button
            variant="contained"
            onClick={() => { void submit(); }}
            disabled={!online || mutation.isPending || refusal?.kind === 'conflict'}
          >
            {mutation.isPending ? 'Recording…' : refusal?.kind === 'error' ? 'Retry' : 'Record decision'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
