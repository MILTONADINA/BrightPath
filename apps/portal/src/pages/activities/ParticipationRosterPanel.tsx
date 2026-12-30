/**
 * Participation roster (US-03.2, BP-ACTIVITY-PARTICIPATION-RECORD-001; feature
 * 03 Screen Requirements): loading; empty; refusal rows explaining
 * CONSENT_MISSING / CUSTODY_UNRESOLVED / NOT_ELIGIBLE in plain language;
 * withdraw confirmation; single-flight replay-safe submit (INV-CONC-010).
 * Record and withdraw controls render only for operations present in
 * `enabledOperations` (INV-TRUTH-003); the default set is empty. Recording a
 * participation publishes no name or photo (FR-001), and this roster shows no
 * conduct, ability or ranking column.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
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
import {
  fetchParticipations,
  NO_ENABLED_ACTIVITY_OPERATIONS,
  type EnabledActivityOperations,
  type ParticipationRow,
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
import ParticipationEnrolForm, { type ParticipationRefusal } from './ParticipationEnrolForm';
import ParticipationWithdrawDialog from './ParticipationWithdrawDialog';
import { PARTICIPATION_REFUSAL_TEXT } from './participationRefusals';
import { CursorPager } from './useCursorList';
import { useCursorList } from './useCursorList.helpers';

interface Props {
  activityId?: string | null;
  enabledOperations?: EnabledActivityOperations;
}

export default function ParticipationRosterPanel({
  activityId = null,
  enabledOperations = NO_ENABLED_ACTIVITY_OPERATIONS,
}: Props) {
  const canRecord = enabledOperations.has('ACTIVITY_PARTICIPATION_RECORD');
  const canWithdraw = enabledOperations.has('ACTIVITY_PARTICIPATION_WITHDRAW');
  const list = useCursorList('participations', fetchParticipations, {
    activity_id: activityId ?? undefined,
  });
  const [refusals, setRefusals] = useState<ParticipationRefusal[]>([]);
  const [withdrawing, setWithdrawing] = useState<ParticipationRow | null>(null);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6" component="h2">
        Participation roster
      </Typography>
      <OnlineOnlyNotice />

      {canRecord && activityId ? (
        <ParticipationEnrolForm
          activityId={activityId}
          onRecorded={() => void list.query.refetch()}
          onRefused={(refusal) => setRefusals((prev) => [refusal, ...prev].slice(0, 20))}
        />
      ) : null}

      {refusals.length > 0 ? (
        <Stack spacing={1} aria-label="Refused participation requests">
          {refusals.map((refusal) => {
            const text = PARTICIPATION_REFUSAL_TEXT[refusal.code];
            return (
              <Alert
                key={refusal.key}
                severity="warning"
                onClose={() => setRefusals((prev) => prev.filter((r) => r.key !== refusal.key))}
              >
                <AlertTitle>
                  Not recorded: {text.title} (learner {refusal.learner_id}, period {refusal.period_id})
                </AlertTitle>
                {text.detail}
              </Alert>
            );
          })}
        </Stack>
      ) : null}

      {list.query.isLoading ? <PanelSkeleton label="Loading participation roster" /> : null}
      {list.denied ? <PanelDenied what="the participation roster" /> : null}
      {list.query.isError && !list.denied ? (
        <PanelError
          message="The roster could not be loaded. Try again."
          onRetry={() => void list.query.refetch()}
        />
      ) : null}

      {list.query.data ? (
        <Paper variant="outlined">
          {list.rows.length === 0 ? (
            <PanelEmpty>No participations recorded yet</PanelEmpty>
          ) : (
            <Table size="small" aria-label="Participation roster">
              <TableHead>
                <TableRow>
                  <TableCell>Learner</TableCell>
                  <TableCell>Period</TableCell>
                  <TableCell>From</TableCell>
                  <TableCell>To</TableCell>
                  <TableCell>Status</TableCell>
                  {canWithdraw ? <TableCell>Actions</TableCell> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {list.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 320 }}>
                      {row.learner_display_name || row.learner_id}
                    </TableCell>
                    <TableCell>{row.period_id}</TableCell>
                    <TableCell>{formatSchoolTime(row.effective_from)}</TableCell>
                    <TableCell>{formatSchoolTime(row.effective_to)}</TableCell>
                    <TableCell>
                      <StateChip label={row.status === 'withdrawn' ? 'Withdrawn' : 'Taking part'} />
                    </TableCell>
                    {canWithdraw ? (
                      <TableCell>
                        {row.status !== 'withdrawn' ? (
                          <Button
                            size="small"
                            onClick={() => setWithdrawing(row)}
                            aria-label={`Withdraw ${row.learner_display_name || row.learner_id}`}
                          >
                            Withdraw
                          </Button>
                        ) : null}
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

      {canWithdraw ? (
        <ParticipationWithdrawDialog
          participation={withdrawing}
          onClose={() => setWithdrawing(null)}
          onWithdrawn={() => {
            setWithdrawing(null);
            void list.query.refetch();
          }}
        />
      ) : null}
    </Box>
  );
}
