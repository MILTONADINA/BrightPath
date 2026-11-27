/**
 * Proposed versus published seating plans for one slot (US-87.5, US-87.8).
 * A proposal is deterministic input only and confers no authority; a person
 * must review it and press publish. Prior versions are retained.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  diffSeatPlans,
  getSeatPlan,
  listSeatPlans,
  proposeSeatPlan,
  publishSeatPlan,
  toScheduleApiError,
} from '@/lib/api/tertiary-exams-schedule';
import { EmptyMessage, ErrorPanel, LoadingRows, StaleReferenceHint, StatusChip } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';
import { SeatPlanDiffView } from './SeatPlanDiffView';

const KEY = 'tertiary-exams-schedule';

export function SeatPlanPanel({ slotId }: { slotId: string }) {
  const online = useOnline();
  const plansKey = [KEY, 'seat-plans', slotId];
  const plans = useQuery({ queryKey: plansKey, queryFn: () => listSeatPlans(slotId) });
  const [tab, setTab] = useState<'proposed' | 'published'>('proposed');
  const [planId, setPlanId] = useState('');
  const [invigilators, setInvigilators] = useState('1');
  const [reviewed, setReviewed] = useState(false);

  const sorted = useMemo(() => [...(plans.data ?? [])].sort((a, b) => b.plan_version - a.plan_version), [plans.data]);
  const shown = sorted.filter((p) => (tab === 'published' ? p.status === 'published' : p.status !== 'published'));
  const selected = sorted.find((p) => p.id === planId) ?? null;
  const prior = selected ? sorted.find((p) => p.plan_version < selected.plan_version) ?? null : null;

  const detail = useQuery({
    queryKey: [KEY, 'seat-plan', slotId, planId],
    queryFn: () => getSeatPlan(slotId, planId),
    enabled: Boolean(planId),
  });
  const priorDetail = useQuery({
    queryKey: [KEY, 'seat-plan', slotId, prior?.id],
    queryFn: () => getSeatPlan(slotId, prior?.id ?? ''),
    enabled: Boolean(prior),
  });
  const diff = detail.data && priorDetail.data ? diffSeatPlans(priorDetail.data.items, detail.data.items) : null;

  const propose = useIntentMutation(
    (count: number, intentId: string) => proposeSeatPlan(slotId, count, intentId),
    [plansKey],
  );
  const publish = useIntentMutation(
    (id: string, intentId: string) => publishSeatPlan(slotId, id, intentId),
    [plansKey],
  );
  const count = Number(invigilators);
  const countValid = Number.isInteger(count) && count >= 1 && count <= 20;
  const publishConflict = publish.error && toScheduleApiError(publish.error).kind === 'conflict';

  const choose = (id: string) => {
    setPlanId(id);
    setReviewed(false);
    publish.startNewIntent();
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Seating plans
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        A proposal is a suggestion, not a decision. It seats no one and appoints
        no invigilator until a person reviews it and publishes it.
      </Alert>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-start' }} sx={{ mb: 2 }}>
        <TextField
          size="small"
          type="number"
          label="Invigilators required"
          value={invigilators}
          onChange={(e) => {
            propose.startNewIntent();
            setInvigilators(e.target.value);
          }}
          inputProps={{ min: 1, max: 20 }}
          error={!countValid}
        />
        <Button variant="outlined" disabled={!online || !countValid || propose.isPending} onClick={() => propose.mutate(count)}>
          {propose.isPending ? 'Proposing...' : 'Generate proposal'}
        </Button>
      </Stack>
      {propose.error ? <ErrorPanel error={propose.error} context="seating proposal" /> : null}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} aria-label="Plan status">
        <Tab value="proposed" label="Proposed" />
        <Tab value="published" label="Published" />
      </Tabs>
      {plans.isLoading ? (
        <LoadingRows label="Loading seating plans" />
      ) : plans.error ? (
        <ErrorPanel error={plans.error} context="seating plans" onRetry={() => { void plans.refetch(); }} />
      ) : shown.length === 0 ? (
        <EmptyMessage>{tab === 'published' ? 'No plan has been published.' : 'No proposals yet.'}</EmptyMessage>
      ) : (
        <Stack spacing={1} sx={{ mt: 1 }} role="list" aria-label={`${tab} plans`}>
          {shown.map((p) => (
            <Stack key={p.id} direction="row" spacing={1} alignItems="center" role="listitem">
              <StatusChip label={p.status === 'published' ? 'Published' : 'Proposed'} tone={p.status === 'published' ? 'ok' : 'pending'} />
              <Typography sx={{ flex: 1 }}>
                Version {p.plan_version}: capacity {p.capacity}, {p.invigilators_required} invigilator(s)
                {p.published_at ? `, published ${new Date(p.published_at).toLocaleString()}` : ''}
              </Typography>
              <Button size="small" onClick={() => choose(p.id)} aria-pressed={planId === p.id}>
                Review
              </Button>
            </Stack>
          ))}
        </Stack>
      )}

      {selected ? (
        <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
          <Typography variant="subtitle1" component="h3" gutterBottom>
            Version {selected.plan_version} review
          </Typography>
          {detail.isLoading || priorDetail.isLoading ? (
            <LoadingRows rows={2} label="Loading plan detail" />
          ) : detail.error ?? priorDetail.error ? (
            <ErrorPanel error={detail.error ?? priorDetail.error} context="seating plan" />
          ) : (
            <SeatPlanDiffView diff={diff} priorVersion={prior?.plan_version ?? null} />
          )}
          {selected.status !== 'published' ? (
            <Stack spacing={1} sx={{ mt: 2 }}>
              <FormControlLabel
                control={<Checkbox checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />}
                label="I have reviewed capacity, accessibility, safety and the changes above"
              />
              <Button
                variant="contained"
                sx={{ alignSelf: 'flex-start' }}
                disabled={!online || !reviewed || publish.isPending || Boolean(publishConflict)}
                onClick={() => publish.mutate(selected.id)}
              >
                {publish.isPending ? 'Publishing...' : 'Publish this plan'}
              </Button>
            </Stack>
          ) : null}
          {publish.isSuccess ? (
            <Typography role="status" sx={{ mt: 1 }}>
              Plan published{publish.data?.replayed ? ' (this request had already been applied)' : ''}.
            </Typography>
          ) : null}
          {publish.error ? <ErrorPanel error={publish.error} context="seating plan publication" /> : null}
          {publishConflict ? <StaleReferenceHint /> : null}
        </Paper>
      ) : null}
    </Paper>
  );
}
