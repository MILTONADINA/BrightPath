/**
 * Competency assessment (feature 91, Screen Requirements item 2).
 *
 * New assessments go through the attempt and component-outcome flow: open an
 * attempt under the reassessment policy, then record each immutable component
 * outcome in the effective rule's vocabulary, with an approved accommodation
 * where needed. This dialog never derives, sends or shows a client-computed
 * overall result (FR-008); the legacy theory/practical form and its hard-coded
 * both-competent assumption are gone (FR-006). Online-only.
 */
import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useAuth } from '@/contexts/AuthContext';
import {
  useCompetencyAccommodations,
  useCompetencyAttempts,
  useCompetencyRuleVersion,
  useCompetencyUnitVersionOptions,
} from '@/hooks/useTvet/competencyAttempts';
import { AccommodationDialog } from './competency-attempts/AccommodationDialog';
import { AccommodationReadNotice } from './competency-attempts/AccommodationReadNotice';
import { LearnerPicker } from './competency-attempts/LearnerPicker';
import type { Student } from '@/lib/api/students/core';
import { AssignedAdjustments } from './accommodations/AssignedAdjustments';
import { AttemptHistory } from './competency-attempts/AttemptHistory';
import { ComponentOutcomeDialog } from './competency-attempts/ComponentOutcomeDialog';
import { OpenAttemptDialog } from './competency-attempts/OpenAttemptDialog';
import {
  competencyReadUnavailable,
  type CompetencyAccommodation,
  type CompetencyAttempt,
} from './competency-attempts/competency-contract';
import {
  COMPETENCY_OFFLINE_COPY,
  describeCompetencyRefusal,
  useCompetencyOnline,
} from './competency-attempts/competency-copy';

interface CompetencyAssessmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = null | 'attempt' | 'outcome' | 'accommodation';

function mergeById<T extends { id: string }>(server: T[], local: T[]): T[] {
  const map = new Map<string, T>();
  for (const row of server) map.set(row.id, row);
  for (const row of local) if (!map.has(row.id)) map.set(row.id, row);
  return [...map.values()];
}

export function CompetencyAssessmentDialog({ open, onOpenChange }: CompetencyAssessmentDialogProps) {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useCompetencyOnline();
  // Held here: the picker unmounts while a step dialog is open.
  const [picked, setPicked] = useState<Student | null>(null);
  const [unitVersionId, setUnitVersionId] = useState('');
  const [step, setStep] = useState<Step>(null);
  const [sessionAttempts, setSessionAttempts] = useState<CompetencyAttempt[]>([]);
  const [sessionAccommodations, setSessionAccommodations] = useState<CompetencyAccommodation[]>([]);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);

  const learner = picked?.id ?? '';
  const units = useCompetencyUnitVersionOptions(organizationId);
  const unitVersion = units.data?.data.find((u) => u.id === unitVersionId) ?? null;
  const rule = useCompetencyRuleVersion(organizationId, unitVersion?.rule_version_id ?? null);
  const attemptsQuery = useCompetencyAttempts(organizationId, learner, unitVersion?.unit_key ?? '', unitVersion?.id ?? '');
  const accommodationsQuery = useCompetencyAccommodations(organizationId, learner, unitVersion?.id ?? '');

  const attempts = useMemo(
    () =>
      mergeById(attemptsQuery.data?.data ?? [], sessionAttempts).filter(
        (a) => a.student_id === learner && a.unit_version_id === unitVersion?.id,
      ),
    [attemptsQuery.data, sessionAttempts, learner, unitVersion?.id],
  );
  const accommodations = useMemo(
    () =>
      mergeById(accommodationsQuery.data?.data ?? [], sessionAccommodations).filter(
        (a) => a.student_id === learner && a.unit_version_id === unitVersion?.id,
      ),
    [accommodationsQuery.data, sessionAccommodations, learner, unitVersion?.id],
  );
  const selected = attempts.find((a) => a.id === selectedAttemptId) ?? null;
  const ruleView = rule.data ?? null;
  const currentAccommodations = accommodations.filter((a) => !accommodations.some((o) => o.supersedes === a.id));

  const reset = () => {
    setPicked(null);
    setUnitVersionId('');
    setStep(null);
    setSessionAttempts([]);
    setSessionAccommodations([]);
    setSelectedAttemptId(null);
  };

  const close = () => {
    reset();
    onOpenChange(false);
  };

  const onOpened = (attempt: CompetencyAttempt) => {
    setSessionAttempts((prev) => mergeById([attempt], prev));
    setSelectedAttemptId(attempt.id);
  };

  if (!organizationId) {
    return (
      <Dialog open={open} onClose={close} aria-labelledby="assessment-title">
        <DialogTitle id="assessment-title">Record competency assessment</DialogTitle>
        <DialogContent>
          <Alert severity="warning">No school is selected for this account.</Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }

  const unitsRefusal = units.isError ? describeCompetencyRefusal(units.error) : null;

  return (
    <>
      <Dialog open={open && step === null} onClose={close} fullWidth maxWidth="md" aria-labelledby="assessment-title">
        <DialogTitle id="assessment-title">Record competency assessment</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {!online && <Alert severity="warning">{COMPETENCY_OFFLINE_COPY}</Alert>}
            <LearnerPicker
              organizationId={organizationId}
              value={picked}
              onChange={(student) => {
                setPicked(student);
                setSelectedAttemptId(null);
              }}
            />
            {units.isPending ? (
              <Skeleton variant="rounded" height={56} aria-label="Loading units" />
            ) : unitsRefusal ? (
              <Alert
                severity={unitsRefusal.kind === 'denied' ? 'error' : 'warning'}
                action={unitsRefusal.kind === 'denied' ? undefined : <Button onClick={() => void units.refetch()}>Retry</Button>}
              >
                {unitsRefusal.kind === 'denied' ? unitsRefusal.message : 'The competency units could not be loaded.'}
              </Alert>
            ) : (units.data?.data.length ?? 0) === 0 ? (
              <Alert severity="info">No competency units are defined for this school yet.</Alert>
            ) : (
              <TextField
                select
                label="Competency unit version"
                value={unitVersionId}
                onChange={(e) => {
                  setUnitVersionId(e.target.value);
                  setSelectedAttemptId(null);
                }}
              >
                {(units.data?.data ?? []).map((u) => (
                  <MenuItem key={u.id} value={u.id}>
                    {u.unit_key}, version {u.version_no} ({u.state})
                  </MenuItem>
                ))}
              </TextField>
            )}
            {unitVersion && rule.isPending && <Skeleton variant="rounded" height={40} aria-label="Loading rule" />}
            {unitVersion && rule.isError && (
              <Alert severity="warning">
                {competencyReadUnavailable(rule.error)
                  ? 'The rule details for this unit are not available. Outcome and accommodation entry stay disabled.'
                  : 'The rule for this unit could not be loaded.'}
              </Alert>
            )}
            {unitVersion && learner && accommodationsQuery.isError && (
              <AccommodationReadNotice
                error={accommodationsQuery.error}
                onRetry={() => void accommodationsQuery.refetch()}
              />
            )}
            {unitVersion && learner && accommodationsQuery.data?.next_cursor && (
              <Alert severity="info">Only the newest 100 approval records are shown.</Alert>
            )}
            {unitVersion && learner && currentAccommodations.length > 0 && (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {currentAccommodations.map((a) => (
                  <Chip
                    key={a.id}
                    label={
                      a.withdrawn
                        ? `${a.accommodation_key}: withdrawn, reference ${a.approval_reference}`
                        : `${a.accommodation_key}: approval ${a.approval_reference}`
                    }
                  />
                ))}
              </Box>
            )}
            {unitVersion && learner && (
              <Box>
                {attemptsQuery.isPending && attemptsQuery.fetchStatus !== 'idle' ? (
                  <Skeleton variant="rounded" height={80} aria-label="Loading attempts" />
                ) : (
                  <AttemptHistory
                    attempts={attempts}
                    selectedId={selectedAttemptId}
                    onSelect={(a) => setSelectedAttemptId(a.id)}
                    partial={attemptsQuery.isError}
                  />
                )}
                {selected && <AssignedAdjustments organizationId={organizationId} attemptId={selected.id} />}
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={close}>Close</Button>
          <Button disabled={!online || !unitVersion || !learner} onClick={() => setStep('accommodation')}>
            Record accommodation
          </Button>
          <Button disabled={!online || !selected} onClick={() => setStep('outcome')}>
            Record component outcome
          </Button>
          <Button variant="contained" disabled={!online || !unitVersion || !learner} onClick={() => setStep('attempt')}>
            Open attempt
          </Button>
        </DialogActions>
      </Dialog>
      {unitVersion && learner && step === 'attempt' && (
        <OpenAttemptDialog
          open
          onClose={() => setStep(null)}
          organizationId={organizationId}
          studentId={learner}
          unitVersion={unitVersion}
          rule={ruleView}
          priorAttempts={attemptsQuery.isSuccess ? attempts.length : null}
          onOpened={onOpened}
        />
      )}
      {selected && step === 'outcome' && (
        <ComponentOutcomeDialog
          open
          onClose={() => setStep(null)}
          organizationId={organizationId}
          attempt={selected}
          rule={ruleView}
          accommodations={accommodations}
          onRecorded={(outcome) =>
            setSessionAttempts((prev) =>
              mergeById([{ ...selected, outcomes: [...selected.outcomes, outcome] }], prev),
            )
          }
        />
      )}
      {unitVersion && learner && step === 'accommodation' && (
        <AccommodationDialog
          open
          onClose={() => setStep(null)}
          organizationId={organizationId}
          studentId={learner}
          unitVersion={unitVersion}
          rule={ruleView}
          existing={accommodations}
          onRecorded={(record) => setSessionAccommodations((prev) => [...prev, record])}
        />
      )}
    </>
  );
}
