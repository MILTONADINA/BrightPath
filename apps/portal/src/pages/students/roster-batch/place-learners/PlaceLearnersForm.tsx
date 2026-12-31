/**
 * One published cohort version and a start day; the learners are the batch's
 * own. While a request is unanswered the same intent is sent again, so a lost
 * response cannot place anyone twice.
 */
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/api/backend-api-client';
import type { LearnerBatchItem } from '@/lib/api/learner-batches';
import { EnrolmentPolicyPanel, type PolicyView } from '@/pages/academic/EnrolmentPolicyPanel';
import { enrolmentRefusal } from '@/pages/academic/enrolment/enrolment-acts.strings';
import { isSaveOutcomeUnknown, saveFailureStatus } from '@/lib/domain-persistence/save-outcome';
import {
  commitPlacement,
  createPlacement,
  isFinished,
  loadCreatedLearners,
  loadPublishedCohorts,
  loadUnplaced,
  type PlacementRequest,
} from './place-learners-api';
import { EXISTING_RECORD_KIND, NOT_FINISHED, PLACE_REASONS, REASON_FALLBACK } from './place-learners.strings';

const targetSx = { minBlockSize: 48 } as const;

/** Today in the person's own time zone, as YYYY-MM-DD. */
function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** One line per reason, so a mostly placed batch does not list every learner. */
function byReason(items: LearnerBatchItem[]): [string, string[]][] {
  const grouped = new Map<string, string[]>();
  for (const item of items) {
    const reason = PLACE_REASONS[item.error_code ?? ''] ?? REASON_FALLBACK;
    grouped.set(reason, [...(grouped.get(reason) ?? []), item.learner_number]);
  }
  return [...grouped];
}

export function PlaceLearnersForm({
  organizationId,
  onboardingBatchId,
  online,
}: {
  organizationId: string;
  onboardingBatchId: string;
  online: boolean;
}) {
  const queryClient = useQueryClient();
  const learners = useQuery({
    queryKey: ['place-learners', onboardingBatchId],
    queryFn: () => loadCreatedLearners(onboardingBatchId),
    retry: false,
  });
  const cohorts = useQuery({ queryKey: ['place-cohorts', organizationId], queryFn: loadPublishedCohorts, retry: false });
  const policy = useQuery({
    queryKey: ['enrol-published-policy', organizationId],
    queryFn: async () =>
      (await backendApi.get<{ policy: PolicyView | null }>('/enrolment-prerequisite-policies/published')).data,
    staleTime: 0,
    retry: false,
  });
  const [cohortId, setCohortId] = useState('');
  const [startDay, setStartDay] = useState(localToday);
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<number | null>(null);
  const [refused, setRefused] = useState<LearnerBatchItem[]>([]);
  const [problem, setProblem] = useState('');
  const kept = useRef<PlacementRequest | null>(null);
  const attempt = useRef(0);

  if (learners.isLoading || cohorts.isLoading || policy.isLoading) {
    return <CircularProgress aria-label="Loading placement choices" />;
  }
  if (learners.isError || cohorts.isError || policy.isError) {
    return (
      <Alert severity="error" role="alert">
        The learners, classes or policy could not be loaded. Reload the page to try again.
      </Alert>
    );
  }

  const inForce = policy.data?.policy ?? null;
  const listed = !!inForce?.prerequisite_kinds.includes(EXISTING_RECORD_KIND);
  const published = cohorts.data ?? [];
  const chosen = learners.data ?? [];

  async function place() {
    const same = kept.current;
    const request: PlacementRequest =
      same && same.cohort_version_id === cohortId && same.effective_from === startDay
        ? same
        : {
            organization_id: organizationId,
            cohort_version_id: cohortId,
            effective_from: startDay,
            intent_id: crypto.randomUUID(),
            items: chosen.map((learner) => ({ ...learner, item_id: crypto.randomUUID() })),
          };
    kept.current = request;
    setBusy(true);
    setProblem('');
    attempt.current += 1;
    try {
      const done = await commitPlacement(await createPlacement(request), request.intent_id, attempt.current);
      if (!isFinished(done)) return setProblem(NOT_FINISHED);
      setRefused(done.counts.committed === done.total_items ? [] : await loadUnplaced(done.batch_id));
      setPlaced(done.counts.committed);
      kept.current = null;
      void queryClient.invalidateQueries({ queryKey: ['school-learner-batches', organizationId] });
    } catch (error) {
      if (isSaveOutcomeUnknown(error) || saveFailureStatus(error) === 429) return setProblem(NOT_FINISHED);
      kept.current = null;
      setProblem(enrolmentRefusal(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack spacing={2} component="section" aria-labelledby="place-learners-title" sx={{ maxWidth: 560 }}>
      <Typography id="place-learners-title" variant="h6" component="h2">
        Place these learners in a class
      </Typography>
      {!listed && (
        <>
          <Alert severity="warning">
            To place learners already on your records, publish a policy that lists {EXISTING_RECORD_KIND}.
          </Alert>
          <EnrolmentPolicyPanel
            organizationId={organizationId}
            current={inForce}
            onPublished={() => void queryClient.invalidateQueries({ queryKey: ['enrol-published-policy', organizationId] })}
          />
        </>
      )}
      {published.length === 0 && <Alert severity="info">No class or cohort is published yet.</Alert>}
      <TextField
        select
        label="Class or cohort"
        value={cohortId}
        onChange={(event) => setCohortId(event.target.value)}
        disabled={busy}
      >
        {published.map((cohort) => (
          <MenuItem key={cohort.id} value={cohort.id}>
            {cohort.name} ({cohort.level_code})
          </MenuItem>
        ))}
      </TextField>
      <TextField
        type="date"
        label="Start day"
        value={startDay}
        onChange={(event) => setStartDay(event.target.value)}
        disabled={busy}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <Button
        variant="contained"
        onClick={() => void place()}
        disabled={!online || busy || !listed || !cohortId || !startDay || chosen.length === 0}
        sx={targetSx}
      >
        Place learners now
      </Button>
      <Typography variant="body2" color="text.secondary">
        This batch created {chosen.length} learners. Those already placed are left as they are.
      </Typography>
      {problem && (
        <Alert severity="error" role="alert">
          {problem}
        </Alert>
      )}
      {placed !== null && (
        <Alert severity={refused.length ? 'warning' : 'success'} role="status">
          {placed} learners placed.
          {byReason(refused).map(([reason, numbers]) => (
            <Typography key={reason} variant="body2">
              {numbers.length} not placed: {reason} {numbers.slice(0, 10).join(', ')}
              {numbers.length > 10 ? ' and more' : ''}
            </Typography>
          ))}
        </Alert>
      )}
    </Stack>
  );
}
