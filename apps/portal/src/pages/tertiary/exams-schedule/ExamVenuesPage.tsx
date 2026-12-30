/**
 * Exam venues (feature 87, US-87.4).
 *
 * Capacity plus evidence validity per required kind, with expiry warnings.
 * A venue that is not schedulable is shown disabled with its reason. When the
 * evidence state cannot be read the venue is treated as unschedulable (deny by
 * default); the backend decides at scheduling and publication time.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  EVIDENCE_EXPIRY_WARNING_DAYS,
  describeVenue,
  evidenceLabel,
  listExamVenues,
  withdrawVenueEvidence,
  type ExamVenueRow,
  type VenueEvidenceRow,
} from '@/lib/api/tertiary-exams-schedule';
import { EmptyMessage, ErrorPanel, LoadingRows, OnlineOnlyNotice, StatusChip } from './shared/ScheduleStates';
import { usePagedRows } from './shared/usePagedRows';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';
import { VenueEvidenceDialog } from './VenueEvidenceDialog';

const venuesKey = ['tertiary-exams-schedule', 'venues'] as const;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ExamVenuesPage() {
  const online = useOnline();
  const venues = useQuery({ queryKey: venuesKey, queryFn: listExamVenues });
  const { visible, pager } = usePagedRows(venues.data);
  const [evidenceFor, setEvidenceFor] = useState<ExamVenueRow | null>(null);
  const [recorded, setRecorded] = useState<Record<string, VenueEvidenceRow[]>>({});
  const withdraw = useIntentMutation(
    (evidenceId: string, intentId: string) => withdrawVenueEvidence(evidenceId, intentId),
    [venuesKey as unknown as unknown[]],
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Exam venues"
        description="Capacity and current safety, accessibility, power and equipment evidence for each venue."
      />
      <OnlineOnlyNotice />
      <Alert severity="info">
        A venue is schedulable only while every required kind of evidence is
        current. Evidence ending within {EVIDENCE_EXPIRY_WARNING_DAYS} days is
        flagged as expiring.
      </Alert>
      {withdraw.error ? <ErrorPanel error={withdraw.error} context="evidence withdrawal" /> : null}

      {venues.isLoading ? (
        <LoadingRows label="Loading venues" />
      ) : venues.error ? (
        <ErrorPanel error={venues.error} context="venue list" onRetry={() => { void venues.refetch(); }} />
      ) : (venues.data ?? []).length === 0 ? (
        <EmptyMessage>No exam venues have been set up.</EmptyMessage>
      ) : (
        <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label="Exam venues">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Venue</TableCell>
                <TableCell scope="col">Capacity</TableCell>
                <TableCell scope="col">Evidence</TableCell>
                <TableCell scope="col">Scheduling</TableCell>
                <TableCell scope="col">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((venue) => {
                const status = describeVenue(venue);
                const mine = recorded[venue.id] ?? [];
                return (
                  <TableRow key={venue.id} aria-disabled={!status.schedulable}>
                    <TableCell>
                      <Typography fontWeight={500} color={status.schedulable ? 'text.primary' : 'text.secondary'}>
                        {venue.venue_name}
                      </Typography>
                      {venue.location ? <Typography variant="caption">{venue.location}</Typography> : null}
                    </TableCell>
                    <TableCell>{venue.capacity ?? 'Not set'}</TableCell>
                    <TableCell>
                      {status.evidenceReadable ? (
                        <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                          {status.kinds.map((k) => (
                            <StatusChip
                              key={k.kind}
                              tone={k.state === 'current' ? 'ok' : k.state === 'expiring' ? 'warning' : 'blocked'}
                              label={
                                k.state === 'missing'
                                  ? `${evidenceLabel(k.kind)}: missing`
                                  : `${evidenceLabel(k.kind)}: ${k.state === 'expiring' ? 'expires' : 'until'} ${formatDate(k.validUntil)}`
                              }
                            />
                          ))}
                        </Stack>
                      ) : (
                        <StatusChip tone="unknown" label="Evidence not readable here" />
                      )}
                      {mine.map((e) => (
                        <Stack key={e.id} direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                          <Typography variant="caption">
                            Recorded now: {evidenceLabel(e.evidence_kind)} ({e.evidence_ref}), {formatDate(e.valid_from)} to {formatDate(e.valid_until)}
                          </Typography>
                          <Button
                            size="small"
                            disabled={!online || withdraw.isPending}
                            onClick={() => {
                              withdraw.startNewIntent();
                              withdraw.mutate(e.id, {
                                onSuccess: () =>
                                  setRecorded((prev) => ({
                                    ...prev,
                                    [venue.id]: (prev[venue.id] ?? []).filter((x) => x.id !== e.id),
                                  })),
                              });
                            }}
                          >
                            Withdraw
                          </Button>
                        </Stack>
                      ))}
                    </TableCell>
                    <TableCell>
                      {status.schedulable ? (
                        <StatusChip tone="ok" label="Schedulable" />
                      ) : (
                        <>
                          <StatusChip tone="blocked" label="Unschedulable" />
                          <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
                            {status.reason}
                          </Typography>
                        </>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button size="small" variant="outlined" disabled={!online} onClick={() => setEvidenceFor(venue)}>
                        Record evidence
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pager}
        </Paper>
      )}

      <VenueEvidenceDialog
        venue={evidenceFor}
        venuesKey={venuesKey}
        onClose={() => setEvidenceFor(null)}
        onRecorded={(venueId, row) =>
          setRecorded((prev) => ({ ...prev, [venueId]: [...(prev[venueId] ?? []), row] }))
        }
      />
    </Box>
  );
}
