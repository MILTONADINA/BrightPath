/**
 * FR-012 / US-01.12 — file ONE appeal against the current published grade.
 * Staff-filed only in FIRST_SCHOOL_PORTAL_V1 (no learner/guardian surface).
 * The deadline and evidence minimum come from the school's signed policy and
 * are enforced by the server; a refusal (422) is shown with its explicit
 * deadline or evidence count. Filing never changes the grade.
 */
import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  APPEAL_EVIDENCE_MAX_REFS,
  APPEAL_EVIDENCE_REF_MAX,
  APPEAL_GROUNDS_MAX,
  fileGradeAppeal,
  normaliseEvidenceRefs,
  type GradeAppealView,
} from '@/lib/api/academic-publication/grade-appeals';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { formatGradeValue, LifecycleErrorAlert } from './LifecycleAlerts';
import { useIntentAction } from './useIntentAction';
import type { LifecycleErrorView } from './lifecycle-errors';

interface Props {
  /** The current PUBLISHED version being appealed. */
  version: GradeVersionView;
  onFiled: (appeal: GradeAppealView) => void;
}

interface AppealPayload {
  versionId: string;
  grounds: string;
  evidenceRefs: string[];
}

export function parseEvidenceLines(text: string): string[] {
  return normaliseEvidenceRefs(text.split(/\r?\n/));
}

export function validateAppeal(grounds: string, refs: string[]) {
  const errors: { grounds?: string; evidence?: string } = {};
  if (!grounds.trim()) errors.grounds = 'State the grounds of the appeal';
  else if (grounds.length > APPEAL_GROUNDS_MAX) errors.grounds = `At most ${APPEAL_GROUNDS_MAX} characters`;
  if (refs.length > APPEAL_EVIDENCE_MAX_REFS)
    errors.evidence = `At most ${APPEAL_EVIDENCE_MAX_REFS} evidence references`;
  else if (refs.some((r) => r.length > APPEAL_EVIDENCE_REF_MAX))
    errors.evidence = `Each reference is at most ${APPEAL_EVIDENCE_REF_MAX} characters`;
  return errors;
}

function RefusalFacts({ error }: { error: LifecycleErrorView | null }) {
  if (!error?.details) return null;
  if (error.kind === 'deadline' && typeof error.details.deadline_at === 'string') {
    return (
      <Typography variant="body2" data-testid="appeal-deadline-fact">
        Appeal deadline was {new Date(error.details.deadline_at).toLocaleString()}.
      </Typography>
    );
  }
  if (error.kind === 'evidence') {
    return (
      <Typography variant="body2" data-testid="appeal-evidence-fact">
        Evidence required: {String(error.details.required)}; supplied:{' '}
        {String(error.details.supplied)}.
      </Typography>
    );
  }
  return null;
}

export function FileAppealForm({ version, onFiled }: Props) {
  const [grounds, setGrounds] = useState('');
  const [evidence, setEvidence] = useState('');
  const [touched, setTouched] = useState(false);
  const run = useCallback(
    (intentId: string, p: AppealPayload) =>
      fileGradeAppeal(p.versionId, { intentId, grounds: p.grounds, evidenceRefs: p.evidenceRefs }),
    [],
  );
  const action = useIntentAction(run);
  const { reset } = action;

  useEffect(() => {
    reset();
    setGrounds('');
    setEvidence('');
    setTouched(false);
  }, [version.id, reset]);

  const refs = parseEvidenceLines(evidence);
  const errors = validateAppeal(grounds, refs);
  const valid = !errors.grounds && !errors.evidence;

  const handleSubmit = async () => {
    setTouched(true);
    if (!valid && !action.locked) return;
    const out = await action.submit({
      versionId: version.id,
      grounds: grounds.trim(),
      evidenceRefs: refs,
    });
    if (out) onFiled(out);
  };

  const filed = action.result;

  return (
    <Stack spacing={2} data-testid="file-appeal-form">
      <Typography variant="subtitle2">
        Appeal against version {version.version} (
        {formatGradeValue(version.value, version.max_value)})
      </Typography>
      <Alert severity="info">
        Filed by authorized staff. Filing an appeal does not change the published grade; the
        deadline and evidence minimum come from the school&apos;s signed policy.
      </Alert>
      <TextField
        label="Grounds"
        value={grounds}
        onChange={(e) => setGrounds(e.target.value)}
        required
        multiline
        minRows={3}
        disabled={action.locked || action.pending || !!filed}
        error={touched && !!errors.grounds}
        helperText={touched ? errors.grounds : undefined}
        slotProps={{ htmlInput: { maxLength: APPEAL_GROUNDS_MAX } }}
      />
      <TextField
        label="Evidence references (one document id per line)"
        value={evidence}
        onChange={(e) => setEvidence(e.target.value)}
        multiline
        minRows={2}
        disabled={action.locked || action.pending || !!filed}
        error={touched && !!errors.evidence}
        helperText={touched && errors.evidence ? errors.evidence : `${refs.length} distinct reference(s)`}
      />
      <LifecycleErrorAlert error={action.error} />
      <RefusalFacts error={action.error} />
      {filed && (
        <Alert severity="success" data-testid="appeal-filed">
          Appeal filed ({filed.status.toLowerCase()}), {filed.evidence_count} evidence reference(s).
          Appeal window closes {new Date(filed.deadline_at).toLocaleString()}. Appeal id:{' '}
          {filed.id}
        </Alert>
      )}
      <Button
        variant="contained"
        onClick={() => { void handleSubmit(); }}
        disabled={action.pending || !!filed}
        data-testid="appeal-submit"
        sx={{ alignSelf: 'flex-start' }}
      >
        {action.locked ? 'Retry filing' : 'File appeal'}
      </Button>
    </Stack>
  );
}
