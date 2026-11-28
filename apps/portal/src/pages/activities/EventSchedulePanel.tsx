/**
 * Activity and event schedule screen (US-03.3, BP-ACTIVITY-EVENT-SCHEDULE-001,
 * feature 03 Screen Requirements): loading skeleton; empty "No events yet";
 * error with retry; denied on a 403/404 typed refusal; "online only" notice;
 * stale-version conflict dialog showing both versions. The schedule and change
 * controls render only when ACTIVITY_EVENT_SCHEDULE is in `enabledOperations`
 * (INV-TRUTH-003); the default set is empty.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  fetchActivityEvents,
  NO_ENABLED_ACTIVITY_OPERATIONS,
  type ActivityEventRow,
  type EnabledActivityOperations,
} from './activitiesApi';
import {
  OnlineOnlyNotice,
  PanelDenied,
  PanelEmpty,
  PanelError,
  PanelSkeleton,
  StateChip,
} from './ActivityPanelStates';
import { formatSchoolTime } from './ActivityPanelStates.helpers';
import EventConflictDialog, { type EventConflict } from './EventConflictDialog';
import EventFormDialog, { type EventDraft } from './EventFormDialog';
import { draftFromEvent } from './EventFormDialog.helpers';
import { CursorPager } from './useCursorList';
import { useCursorList } from './useCursorList.helpers';

interface Props {
  activityId?: string | null;
  enabledOperations?: EnabledActivityOperations;
}

interface FormState {
  event: ActivityEventRow | null;
  draft: EventDraft | null;
}

export default function EventSchedulePanel({
  activityId = null,
  enabledOperations = NO_ENABLED_ACTIVITY_OPERATIONS,
}: Props) {
  const canSchedule = enabledOperations.has('ACTIVITY_EVENT_SCHEDULE');
  const list = useCursorList('events', fetchActivityEvents, {
    activity_id: activityId ?? undefined,
  });
  const [form, setForm] = useState<FormState | null>(null);
  const [conflict, setConflict] = useState<EventConflict | null>(null);

  const handleConflict = async (pending: Omit<EventConflict, 'saved'>, eventId: string) => {
    setForm(null);
    const refreshed = await list.query.refetch();
    const saved = refreshed.data?.data.find((row) => row.id === eventId) ?? null;
    setConflict({ ...pending, saved });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="h6" component="h2">
          Event schedule
        </Typography>
        {canSchedule && activityId ? (
          <Button variant="contained" onClick={() => setForm({ event: null, draft: null })}>
            Schedule event
          </Button>
        ) : null}
      </Box>

      <OnlineOnlyNotice />

      {list.query.isLoading ? <PanelSkeleton label="Loading events" /> : null}
      {list.denied ? <PanelDenied what="the event schedule" /> : null}
      {list.query.isError && !list.denied ? (
        <PanelError
          message="Events could not be loaded. Try again."
          onRetry={() => void list.query.refetch()}
        />
      ) : null}

      {list.query.data ? (
        <Paper variant="outlined">
          {list.rows.length === 0 ? (
            <PanelEmpty>No events yet</PanelEmpty>
          ) : (
            <Table size="small" aria-label="Event schedule">
              <TableHead>
                <TableRow>
                  <TableCell>Starts</TableCell>
                  <TableCell>Ends</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Version</TableCell>
                  <TableCell>Status</TableCell>
                  {canSchedule ? <TableCell>Actions</TableCell> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {list.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{formatSchoolTime(row.starts_at)}</TableCell>
                    <TableCell>{formatSchoolTime(row.ends_at)}</TableCell>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.location || '-'}</TableCell>
                    <TableCell>{row.current_version}</TableCell>
                    <TableCell>
                      <StateChip label={row.status === 'cancelled' ? 'Cancelled' : 'Scheduled'} />
                    </TableCell>
                    {canSchedule ? (
                      <TableCell>
                        <Button
                          size="small"
                          onClick={() => setForm({ event: row, draft: null })}
                          aria-label={`Change event starting ${formatSchoolTime(row.starts_at)}`}
                        >
                          Change
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <CursorPager
            pageNumber={list.pageNumber}
            hasPrevious={list.hasPrevious}
            hasNext={list.hasNext}
            onPrevious={list.previous}
            onNext={list.next}
          />
        </Paper>
      ) : null}

      {canSchedule ? (
        <>
          <EventFormDialog
            open={form !== null}
            activityId={activityId}
            event={form?.event ?? null}
            initialDraft={form?.draft ?? null}
            onClose={() => setForm(null)}
            onSaved={() => {
              setForm(null);
              void list.query.refetch();
            }}
            onConflict={(pending) => {
              if (form?.event) void handleConflict(pending, form.event.id);
            }}
          />
          <EventConflictDialog
            conflict={conflict}
            onDiscard={() => setConflict(null)}
            onRebase={(saved) => {
              const mine = conflict?.mine;
              setConflict(null);
              setForm({
                event: saved,
                draft: mine
                  ? draftFromEvent({ ...saved, ...mine, location: mine.location ?? null })
                  : null,
              });
            }}
          />
        </>
      ) : null}
    </Box>
  );
}
