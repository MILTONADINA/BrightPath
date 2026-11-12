/**
 * Reinstatement request on an approved deferral (FR-017, US-84.8). This never
 * toggles a status: it asks the backend to revalidate the CURRENT programme
 * availability, prerequisites and rules and record a new superseding
 * decision. A refusal lists every exact revalidation reason the backend gave
 * and leaves the deferral history untouched.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { DeferralItem } from './progression-api';
import {
  REINSTATEMENT_REASON,
  isLocalDate,
  reinstatementReasons,
  requestReinstatement,
  type RecordedDeferral,
} from './progression-write-api';
import { DecisionDialogShell } from './DecisionDialogShell';
import { RecordedConsequences } from './DeferralConsequenceViews';
import { useDecisionWrite } from './useDecisionWrite';
import { formatInstant } from './ProgressionStates';

const MAX_PREREQUISITES = 50;

/** One prerequisite per line; blank lines and repeats dropped. */
export function parsePrerequisites(text: string): string[] {
  return [...new Set(text.split('\n').map((line) => line.trim()).filter(Boolean))];
}

/** Only the current, approved deferral can be reinstated. */
export function canReinstate(row: DeferralItem): boolean {
  return (
    row.kind === 'DEFERRAL' &&
    row.outcome === 'APPROVED' &&
    row.state === 'DEFERRED' &&
    row.superseded_by_id === null
  );
}

interface Props {
  organizationId: string;
  deferral: DeferralItem;
  open: boolean;
  onClose: () => void;
}

export function ReinstatementDialog({ organizationId, deferral, open, onClose }: Props) {
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [prerequisiteText, setPrerequisiteText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const prerequisites = parsePrerequisites(prerequisiteText);

  const write = useDecisionWrite<RecordedDeferral>((intentId) =>
    requestReinstatement(deferral.id, {
      organization_id: organizationId,
      intent_id: intentId,
      effective_from: effectiveFrom,
      satisfied_prerequisites: prerequisites,
    }),
  );

  function submit() {
    const found: Record<string, string> = {};
    if (!isLocalDate(effectiveFrom)) found.from = 'Enter the date reinstatement takes effect.';
    if (prerequisites.length > MAX_PREREQUISITES) {
      found.prerequisites = `List at most ${MAX_PREREQUISITES} prerequisites.`;
    }
    setErrors(found);
    if (Object.keys(found).length === 0) write.send();
  }

  const reasons = write.refusal?.code === 'TERTIARY.REINSTATEMENT.REFUSED'
    ? reinstatementReasons(write.refusal)
    : [];
  const result = write.result;
  const d = write.disabled;

  return (
    <DecisionDialogShell
      open={open}
      titleId="reinstatement-dialog"
      title="Request reinstatement"
      description={`Learner ${deferral.learner_ref}, deferred from ${deferral.effective_from} to ${deferral.effective_to ?? 'not set'} (version ${deferral.version_no}). The backend checks the programme as it is today, not as it was when the learner deferred.`}
      online={write.online}
      pending={write.pending}
      disabled={d}
      blocked={write.blocked}
      refusalMessage={write.refusalMessage}
      refusalExtra={
        reasons.length > 0 && (
          <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5 }} aria-label="Revalidation refusals">
            {reasons.map((reason) => (
              <li key={reason}>
                <Typography variant="body2">
                  {REINSTATEMENT_REASON[reason] ?? reason}
                </Typography>
              </li>
            ))}
          </Box>
        )
      }
      success={
        result && (
          <>
            Reinstatement recorded as version {result.version_no}
            {result.replayed ? ' (already recorded earlier)' : ''}, effective {result.effective_from}.
            Notice {result.notice_ref}. Appeal open until {formatInstant(result.appeal_until)}.
            <RecordedConsequences organizationId={organizationId} deferralId={result.id} />
          </>
        )
      }
      submitLabel="Request reinstatement"
      onSubmit={submit}
      onClose={onClose}
      onReload={() => {
        write.reloadRecords();
        onClose();
      }}
    >
      <TextField
        required
        autoFocus
        type="date"
        label="Reinstatement effective from"
        value={effectiveFrom}
        disabled={d}
        onChange={(e) => setEffectiveFrom(e.target.value)}
        error={Boolean(errors.from)}
        helperText={errors.from ?? 'School calendar date'}
        InputLabelProps={{ shrink: true }}
      />
      <TextField
        multiline
        minRows={3}
        label="Prerequisites the learner now satisfies"
        value={prerequisiteText}
        disabled={d}
        onChange={(e) => setPrerequisiteText(e.target.value)}
        error={Boolean(errors.prerequisites)}
        helperText={
          errors.prerequisites ??
          `One per line (${prerequisites.length}/${MAX_PREREQUISITES}). The backend compares them with the current programme prerequisites.`
        }
      />
      <Typography variant="body2" color="text.secondary">
        The academic, fee, access and return consequences are taken from the current approved
        deferral policy and shown after the decision is recorded.
      </Typography>
    </DecisionDialogShell>
  );
}
