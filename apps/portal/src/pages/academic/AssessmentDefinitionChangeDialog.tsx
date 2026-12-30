/**
 * Change flow for an assessment definition (US-02.2, FR-002, FR-005). A change never edits in
 * place: it writes version N+1 with base_version N (compare-and-set) and keeps version N. The key
 * fields (subject, cohort, period, component) are fixed; changing them is a new definition.
 */
import { useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import { backendApi } from '@/lib/backend-api';
import {
  OFFLINE_COPY,
  newIntentId,
  refusalMessage,
  type AssessmentPolicyVersion,
} from './assessment-screen-shared';
import {
  collisionMessage,
  staleConflictOf,
  validateDefinitionValues,
  valuesBody,
  valuesOf,
  type AssessmentDefinitionVersion,
  type DefinitionValues,
  type StaleConflict,
} from './assessment-definition-draft';
import AssessmentDefinitionValueFields from './AssessmentDefinitionValueFields';
import AssessmentStaleConflictDialog from './AssessmentStaleConflictDialog';
import { useOnlineStatus } from './useOnlineStatus';

function inUseConfirmation(version: number): string {
  return `Grades exist. Saving creates version ${version + 1}; existing grades keep version ${version}.`;
}

interface Props {
  definition: AssessmentDefinitionVersion;
  organizationId: string;
  policies: AssessmentPolicyVersion[];
  known: AssessmentDefinitionVersion[];
  onClose: () => void;
  onSaved: (message: string) => void;
  onReload: () => void;
}

export default function AssessmentDefinitionChangeDialog({
  definition,
  organizationId,
  policies,
  known,
  onClose,
  onSaved,
  onReload,
}: Props) {
  const [values, setValues] = useState<DefinitionValues>(() => valuesOf(definition));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<StaleConflict | null>(null);
  const [intentId, setIntentId] = useState(newIntentId);
  const online = useOnlineStatus();
  const markSaved = useUnsavedDraft(values, saving);
  const leave = useGuardedLeave();
  const close = () => { if (!saving) void leave(async () => onClose()); };
  const n = definition.version;

  const review = () => {
    const found = validateDefinitionValues(values);
    setErrors(found);
    if (Object.keys(found).length === 0) setConfirming(true);
  };

  const save = async () => {
    if (!online) return;
    setSaving(true);
    setServerError(null);
    try {
      const response = await backendApi.put<AssessmentDefinitionVersion & { in_use?: boolean }>(
        `/academic/assessments/${definition.definition_id}`,
        {
          organization_id: organizationId,
          period_id: definition.period_id,
          subject_id: definition.subject_id,
          cohort_id: definition.cohort_id,
          component_key: definition.component_key,
          ...valuesBody(values),
          base_version: n,
          intent_id: intentId,
        },
        { headers: { 'Idempotency-Key': intentId } }
      );
      const saved = response.data;
      markSaved(values);
      onSaved(
        saved.in_use
          ? `Saved as version ${saved.version}. Existing grades keep version ${n}.`
          : `Saved as version ${saved.version}. Version ${n} stays readable.`
      );
    } catch (error) {
      setConfirming(false);
      const stale = staleConflictOf(error);
      if (stale) {
        setConflict(stale);
      } else {
        setServerError(collisionMessage(error, known, definition) ?? refusalMessage(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const startAgain = () => {
    setConflict(null);
    setIntentId(newIntentId());
    void leave(async () => onReload());
  };

  return (
    <>
      <Dialog open onClose={close} aria-labelledby="change-assessment-title" fullWidth maxWidth="sm">
        <DialogTitle id="change-assessment-title">
          Change {definition.component_key} (version {n})
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {!online && (
              <Alert severity="warning" role="status">
                {OFFLINE_COPY}
              </Alert>
            )}
            {serverError && (
              <Alert severity="error" role="alert">
                {serverError}
              </Alert>
            )}
            {confirming ? (
              <DialogContentText role="status">
                {definition.in_use
                  ? inUseConfirmation(n)
                  : `Saving creates version ${n + 1}; version ${n} stays readable.`}
              </DialogContentText>
            ) : (
              <AssessmentDefinitionValueFields
                values={values}
                errors={errors}
                policies={policies}
                holderScope={{
                  organizationId,
                  subject_id: definition.subject_id,
                  cohort_id: definition.cohort_id,
                  period_id: definition.period_id,
                }}
                onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={confirming ? () => setConfirming(false) : close}>
            {confirming ? 'Back' : 'Cancel'}
          </Button>
          {confirming ? (
            <Button variant="contained" onClick={() => { void save(); }} disabled={saving || !online}>
              Save version {n + 1}
            </Button>
          ) : (
            <Button variant="contained" onClick={review} disabled={!online}>
              Review change
            </Button>
          )}
        </DialogActions>
      </Dialog>
      <AssessmentStaleConflictDialog
        conflict={conflict}
        onStartAgain={startAgain}
        onClose={() => setConflict(null)}
      />
    </>
  );
}
