/**
 * Record one immutable component outcome (FR-006, FR-007). Offers only the
 * components the effective rule composes and only that rule's vocabulary
 * values; an evidence form outside the rule needs an approved accommodation.
 * Independence and qualification are enforced by the server
 * (COMPETENCY.ASSESSOR_NOT_INDEPENDENT / ASSESSOR_NOT_QUALIFIED) and shown
 * here. No overall result is derived or sent, and outcomes are never edited
 * or deleted. Without the rule (read unavailable) entry stays disabled.
 */
import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRecordComponentOutcome } from '@/hooks/useTvet/competencyAttempts';
import {
  UUID_RE,
  newCompetencyIntentId,
  type CompetencyAccommodation,
  type CompetencyAttempt,
  type CompetencyComponentOutcome,
  type CompetencyRuleVersionView,
} from './competency-contract';
import {
  COMPETENCY_OFFLINE_COPY,
  describeCompetencyRefusal,
  shortRef,
  useCompetencyOnline,
  type CompetencyRefusal,
} from './competency-copy';

export interface ComponentOutcomeDialogProps {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  attempt: CompetencyAttempt;
  rule: CompetencyRuleVersionView | null;
  /** Approval records for this learner and unit version (withdrawn ones are ignored). */
  accommodations: CompetencyAccommodation[];
  onRecorded: (outcome: CompetencyComponentOutcome) => void;
}

const EMPTY = { componentKey: '', value: '', evidenceForm: '', accommodationId: '', evidenceRefs: '' };

function parseRefs(text: string): { refs: string[]; invalid: boolean } {
  const refs = text.split(/[\s,]+/).map((r) => r.trim()).filter(Boolean);
  return { refs, invalid: refs.some((r) => !UUID_RE.test(r)) || refs.length > 50 };
}

export function ComponentOutcomeDialog({
  open,
  onClose,
  organizationId,
  attempt,
  rule,
  accommodations,
  onRecorded,
}: ComponentOutcomeDialogProps) {
  const online = useCompetencyOnline();
  const mutation = useRecordComponentOutcome();
  const [draft, setDraft] = useState(EMPTY);
  const [intentId, setIntentId] = useState(newCompetencyIntentId);
  const [refusal, setRefusal] = useState<CompetencyRefusal | null>(null);
  const [recorded, setRecorded] = useState<CompetencyComponentOutcome | null>(null);

  // The attempt is bound to its rule version; a different rule is never applied to it.
  const activeRule = rule !== null && rule.id === attempt.rule_version_id ? rule : null;
  const ruleMatches = activeRule !== null;
  const componentKeys = activeRule?.composition.components ?? [];
  const component = activeRule?.components.find((c) => c.key === draft.componentKey);
  const vocabulary = activeRule
    ? [...activeRule.vocabulary.competent, ...activeRule.vocabulary.notYetCompetent]
    : [];

  const usable = useMemo(() => {
    if (!activeRule) return [];
    return accommodations.filter((a) => {
      if (a.withdrawn || a.rule_version_id !== activeRule.id) return false;
      if (accommodations.some((o) => o.supersedes === a.id)) return false;
      const def = activeRule.accommodations.find((d) => d.key === a.accommodation_key);
      return def?.componentKey === draft.componentKey;
    });
  }, [accommodations, draft.componentKey, activeRule]);
  const chosen = usable.find((a) => a.id === draft.accommodationId);
  const chosenDef = chosen
    ? activeRule?.accommodations.find((d) => d.key === chosen.accommodation_key)
    : undefined;
  const evidenceForms = chosenDef ? [chosenDef.evidenceForm] : (component?.evidenceForms ?? []);
  const { refs, invalid: refsInvalid } = parseRefs(draft.evidenceRefs);

  const update = (patch: Partial<typeof EMPTY>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    // A changed payload is a new intent: the server would refuse a reused key with a different body.
    setIntentId(newCompetencyIntentId());
    setRefusal(null);
  };

  const close = () => {
    setDraft(EMPTY);
    setIntentId(newCompetencyIntentId());
    setRefusal(null);
    setRecorded(null);
    onClose();
  };

  const canSubmit =
    ruleMatches && online && !mutation.isPending && !refsInvalid &&
    draft.componentKey !== '' && draft.value !== '' && draft.evidenceForm !== '';

  const submit = async () => {
    if (!canSubmit) return;
    setRefusal(null);
    try {
      const outcome = await mutation.mutateAsync({
        organizationId,
        attemptId: attempt.id,
        intentId,
        componentKey: draft.componentKey,
        value: draft.value,
        evidenceForm: draft.evidenceForm,
        evidenceRefs: refs,
        accommodationId: chosen ? chosen.id : null,
      });
      setRecorded(outcome);
      onRecorded(outcome);
    } catch (error) {
      // Keep the draft and the intent: a retry cannot record a second outcome.
      setRefusal(describeCompetencyRefusal(error));
    }
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="outcome-title">
      <DialogTitle id="outcome-title">Record component outcome (attempt {attempt.attempt_no})</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!ruleMatches && (
            <Alert severity="warning" role="alert">
              The rule for this attempt could not be loaded, so its components and vocabulary are unknown. Outcome entry is
              disabled; nothing is guessed.
            </Alert>
          )}
          {activeRule?.assessorAuthority.requireIndependence && (
            <Alert severity="info">
              This rule requires an independent assessor. If you trained this learner for this unit, another assessor
              must record the component.
            </Alert>
          )}
          {activeRule?.assessorAuthority.requireQualification && (
            <Typography variant="body2">You need a current assessor qualification for this unit and rule.</Typography>
          )}
          {activeRule?.assessorAuthority.requireSecondAssessor && (
            <Typography variant="body2">This rule requires a second assessor for each component.</Typography>
          )}
          <TextField
            select
            label="Component"
            value={draft.componentKey}
            disabled={!ruleMatches || recorded !== null}
            onChange={(e) => update({ componentKey: e.target.value, evidenceForm: '', accommodationId: '' })}
          >
            {componentKeys.map((key) => (
              <MenuItem key={key} value={key}>{key}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Outcome"
            value={draft.value}
            disabled={!ruleMatches || recorded !== null}
            helperText={activeRule ? `Vocabulary of rule version ${activeRule.version}` : undefined}
            onChange={(e) => update({ value: e.target.value })}
          >
            {vocabulary.map((v) => (
              <MenuItem key={v} value={v}>{v}</MenuItem>
            ))}
          </TextField>
          {usable.length > 0 && (
            <TextField
              select
              label="Approved accommodation"
              value={draft.accommodationId}
              disabled={recorded !== null}
              onChange={(e) => update({ accommodationId: e.target.value, evidenceForm: '' })}
            >
              <MenuItem value="">None</MenuItem>
              {usable.map((a) => (
                <MenuItem key={a.id} value={a.id}>{a.accommodation_key}</MenuItem>
              ))}
            </TextField>
          )}
          {chosen && <Chip label={`Approved: ${chosen.approval_reference}`} sx={{ alignSelf: 'flex-start' }} />}
          <TextField
            select
            label="Evidence form"
            value={draft.evidenceForm}
            disabled={!component || recorded !== null}
            onChange={(e) => update({ evidenceForm: e.target.value })}
          >
            {evidenceForms.map((f) => (
              <MenuItem key={f} value={f}>{f}</MenuItem>
            ))}
          </TextField>
          <TextField
            label="Evidence references"
            multiline
            minRows={2}
            value={draft.evidenceRefs}
            disabled={recorded !== null}
            error={refsInvalid}
            helperText={refsInvalid ? 'Enter up to 50 evidence identifiers, one per line.' : 'One evidence identifier per line.'}
            onChange={(e) => update({ evidenceRefs: e.target.value })}
          />
          {!online && <Alert severity="warning">{COMPETENCY_OFFLINE_COPY}</Alert>}
          {refusal && (
            <Alert severity={refusal.kind === 'denied' ? 'error' : 'warning'} role="alert">
              {refusal.message}
            </Alert>
          )}
          {recorded && (
            <Alert severity="success" role="status">
              Outcome recorded for {recorded.component_key} (record {shortRef(recorded.id)}). It cannot be edited or
              deleted; a correction is a new superseding record.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{recorded ? 'Close' : 'Cancel'}</Button>
        {!recorded && (
          <Button variant="contained" onClick={() => { void submit(); }} disabled={!canSubmit}>
            {mutation.isPending ? 'Recording…' : refusal?.kind === 'error' ? 'Retry' : 'Record outcome'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
