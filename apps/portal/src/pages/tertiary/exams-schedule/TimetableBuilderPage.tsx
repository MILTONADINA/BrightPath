/**
 * Timetable builder (feature 87, US-87.4 and US-87.6).
 *
 * Staff-only, online-only. Shows a component-aware grid with explicit
 * pre-publication causes and venue evidence status, and publishes selected
 * draft slots as one atomic schedule version. The backend revalidates every
 * slot; a stale reference answers 409 and nothing is published.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  detectSlotConflicts,
  hasBlockingConflict,
  listExamComponents,
  listExamVenues,
  listTimetableSlots,
} from '@/lib/api/tertiary-exams-schedule';
import {
  EmptyMessage,
  ErrorPanel,
  LoadingRows,
  OnlineOnlyNotice,
} from './shared/ScheduleStates';
import { PeriodSelect } from './shared/PeriodSelect';
import { usePagedRows } from './shared/usePagedRows';
import { useOnline } from './shared/useOnline';
import { TimetableGrid } from './TimetableGrid';
import { ConflictList } from './ConflictList';
import { PublishPreviewDialog } from './PublishPreviewDialog';
import { ComponentDialog } from './ComponentDialog';

const KEY = 'tertiary-exams-schedule';

export default function TimetableBuilderPage() {
  const online = useOnline();
  const [periodId, setPeriodId] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [previewOpen, setPreviewOpen] = useState(false);
  const [componentOpen, setComponentOpen] = useState(false);

  const timetableKey = [KEY, 'timetable', periodId] as const;
  const componentsKey = [KEY, 'components', periodId] as const;
  const slots = useQuery({
    queryKey: timetableKey,
    queryFn: () => listTimetableSlots(periodId),
    enabled: Boolean(periodId),
  });
  const components = useQuery({
    queryKey: componentsKey,
    queryFn: () => listExamComponents(periodId),
    enabled: Boolean(periodId),
  });
  const venues = useQuery({ queryKey: [KEY, 'venues'], queryFn: listExamVenues });

  const sortedSlots = useMemo(
    () =>
      [...(slots.data ?? [])].sort((a, b) =>
        (a.start_instant ?? '').localeCompare(b.start_instant ?? ''),
      ),
    [slots.data],
  );
  const conflicts = useMemo(
    () => detectSlotConflicts(sortedSlots, components.data ?? [], venues.data ?? []),
    [sortedSlots, components.data, venues.data],
  );
  const offeringIds = useMemo(
    () =>
      [...new Set(sortedSlots.map((s) => s.course_offering_id).filter((v): v is string => Boolean(v)))],
    [sortedSlots],
  );
  const { visible, pager } = usePagedRows(sortedSlots);

  const selectedSlots = sortedSlots.filter((s) => selected.has(s.id));
  const blockedSelection = selectedSlots.some((s) => hasBlockingConflict(s.id, conflicts));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const changePeriod = (id: string) => {
    setPeriodId(id);
    setSelected(new Set());
  };

  const loadError = slots.error ?? components.error;
  const loading = slots.isLoading || components.isLoading;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Exam timetable builder"
        description="Schedule exam components into venues, review issues and publish one atomic version."
      />
      <OnlineOnlyNotice />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
        <PeriodSelect value={periodId} onChange={changePeriod} />
        <Button variant="outlined" disabled={!periodId || !online} onClick={() => setComponentOpen(true)}>
          Add component
        </Button>
        <Button
          variant="contained"
          disabled={!online || selectedSlots.length === 0 || blockedSelection}
          onClick={() => setPreviewOpen(true)}
        >
          Preview publication ({selectedSlots.length})
        </Button>
      </Stack>
      {blockedSelection ? (
        <Typography role="status" color="text.secondary">
          At least one selected slot has a blocking issue. Resolve it or remove it from the selection.
        </Typography>
      ) : null}

      {!periodId ? (
        <EmptyMessage>Choose an exam period to see its timetable.</EmptyMessage>
      ) : loading ? (
        <LoadingRows label="Loading timetable" />
      ) : loadError ? (
        <ErrorPanel error={loadError} context="timetable" onRetry={() => { void slots.refetch(); void components.refetch(); }} />
      ) : sortedSlots.length === 0 ? (
        <EmptyMessage>No exams in this period.</EmptyMessage>
      ) : (
        <Paper variant="outlined">
          {venues.error ? (
            <Box sx={{ p: 2 }}>
              <ErrorPanel error={venues.error} context="venue list" />
            </Box>
          ) : null}
          <TimetableGrid
            slots={visible}
            components={components.data ?? []}
            venues={venues.data ?? []}
            conflicts={conflicts}
            selected={selected}
            onToggle={toggle}
          />
          {pager}
        </Paper>
      )}

      {periodId && sortedSlots.length > 0 ? (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="h6" component="h2" gutterBottom>
            Issues before publication
          </Typography>
          <ConflictList conflicts={conflicts} slots={sortedSlots} />
        </Paper>
      ) : null}

      <PublishPreviewDialog
        open={previewOpen}
        slots={selectedSlots}
        timetableKey={timetableKey}
        onClose={() => setPreviewOpen(false)}
        onPublished={() => setSelected(new Set())}
      />
      <ComponentDialog
        open={componentOpen}
        examPeriodId={periodId}
        offeringIds={offeringIds}
        componentsKey={componentsKey}
        onClose={() => setComponentOpen(false)}
      />
    </Box>
  );
}
