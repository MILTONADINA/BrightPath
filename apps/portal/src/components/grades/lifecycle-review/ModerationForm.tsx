/**
 * Record one configured moderation outcome (FR-007, US-01.7). Rendered only
 * when the school's signed policy has a moderation stage and the version is
 * SUBMITTED. Neither outcome publishes; a revision request returns the grade.
 */
import { useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import {
  moderateGradeVersion,
  toGradeReviewError,
  type GradeReviewError,
  type GradeReviewQueueItem,
  type ModerationOutcome,
} from '@/lib/api/academic-publication/grade-reviews';
import { ReviewConflictDeclaration, type ConflictAnswer } from './ReviewConflictDeclaration';
import { ReviewErrorView } from './ReviewErrorView';
import { priorDecision, separationOfDuties } from './review-eligibility';

const NOTE_MAX = 2000;

interface ModerationFormProps {
  item: GradeReviewQueueItem;
  onRecorded: () => void;
}

export function ModerationForm({ item, onRecorded }: ModerationFormProps) {
  const versionId = item.version.id;
  const [conflict, setConflict] = useState<ConflictAnswer>(null);
  const [outcome, setOutcome] = useState<ModerationOutcome | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<GradeReviewError | null>(null);
  const duties = separationOfDuties(item, 'MODERATION');
  const draft = { conflict, outcome, note };
  const markSaved = useUnsavedDraft(draft, busy);

  const canSubmit =
    !busy && !duties.blocked && conflict === 'NONE' && outcome !== null &&
    note.length <= NOTE_MAX;

  const submit = async () => {
    if (!canSubmit || outcome === null) return;
    setBusy(true);
    setError(null);
    try {
      await moderateGradeVersion(versionId, {
        outcome,
        conflict_declared: false,
        note,
      });
      markSaved(draft);
      onRecorded();
    } catch (e: unknown) {
      setError(toGradeReviewError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      component="form"
      aria-label={`Moderate grade version ${item.version.version}`}
      onSubmit={(e) => { e.preventDefault(); void submit(); /* void: errors are captured into state */ }}
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      {duties.blocked && (
        <Box component="p" role="note" sx={{ m: 0, color: 'error.main' }} data-testid="moderation-blocked-reason">
          {duties.reason}
        </Box>
      )}
      <ReviewConflictDeclaration
        name={`moderation-conflict-${versionId}`}
        value={conflict}
        onChange={setConflict}
        disabled={duties.blocked || busy}
      />
      <FormControl disabled={duties.blocked || busy}>
        <FormLabel id={`moderation-outcome-${versionId}`}>Moderation outcome</FormLabel>
        <RadioGroup
          aria-labelledby={`moderation-outcome-${versionId}`}
          value={outcome ?? ''}
          onChange={(e) => setOutcome(e.target.value as ModerationOutcome)}
        >
          <FormControlLabel value="CONFIRMED" control={<Radio />} label="Confirm (moves to approval; does not publish)" />
          <FormControlLabel value="REVISION_REQUESTED" control={<Radio />} label="Request revision (returns to the author)" />
        </RadioGroup>
      </FormControl>
      <TextField
        label="Reviewer note (staff only)"
        multiline
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        disabled={duties.blocked || busy}
        error={note.length > NOTE_MAX}
        helperText={`Recorded with your name as reviewer. ${note.length}/${NOTE_MAX}`}
      />
      <Box>
        <Button type="submit" variant="contained" disabled={!canSubmit}>
          {busy ? 'Recording…' : 'Record moderation outcome'}
        </Button>
      </Box>
      {error && (
        <ReviewErrorView
          error={error}
          original={priorDecision(item, 'MODERATION')}
          onReload={onRecorded}
        />
      )}
    </Box>
  );
}
