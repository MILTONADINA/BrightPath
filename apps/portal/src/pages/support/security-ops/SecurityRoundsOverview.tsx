import { useState } from 'react';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import LocationOffOutlinedIcon from '@mui/icons-material/LocationOffOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import { containsSecurityCompletionClaim } from '@/components/security/SecurityManualProcedurePanel.helpers';
import {
  checkpointLabels,
  useSecurityRoundAssignments,
  useSecurityRoundView,
  type SecurityRoundAssignment,
  type SecurityRoundView,
} from '@/hooks/useSecurityOperations';
import { SECURITY_OPS_UI_COPY, formatSecurityOpsTime } from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';
import { ROUND_STATE_COPY } from './SecurityRoundsOverview.helpers';

/**
 * Rounds overview (US-33.5, FR-008; reads the US-33.2 server verdict).
 *
 * Progress is shown only as "N of M checkpoints observed". The round state is
 * the server-computed verdict (FR-011); the portal never derives completion
 * from rows or sync time, and no text says a round or patrol is complete.
 * The portal records no observation: officers capture on the native app, and
 * a supervisor never writes on another officer's behalf.
 */
function roundProgressText(view: Pick<SecurityRoundView, 'progress' | 'observed' | 'required'>) {
  const fallback = `${view.observed} of ${view.required} checkpoints observed`;
  return view.progress && !containsSecurityCompletionClaim(view.progress)
    ? view.progress
    : fallback;
}

function RoundStateChip({ state }: { state: SecurityRoundView['state'] }) {
  const icon =
    state === 'completed' ? (
      <TaskAltOutlinedIcon fontSize="small" />
    ) : state === 'flagged' ? (
      <FlagOutlinedIcon fontSize="small" />
    ) : (
      <HourglassEmptyOutlinedIcon fontSize="small" />
    );
  return (
    <Chip
      icon={icon}
      label={ROUND_STATE_COPY[state] ?? ROUND_STATE_COPY.incomplete}
      variant="outlined"
      data-testid="round-state"
    />
  );
}

function RoundDetail({ roundId }: { roundId: string }) {
  const view = useSecurityRoundView(roundId);
  if (view.isLoading) return <SecurityOpsLoading label="Loading round" />;
  if (view.error || !view.data) {
    return (
      <SecurityOpsRefusal
        title="Could not load"
        error={view.error}
        onRetry={() => void view.refetch()}
      />
    );
  }
  const round = view.data;
  return (
    <Box sx={{ mt: 2 }} aria-live="polite">
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontWeight: 600 }} data-testid="round-progress">
          {roundProgressText(round)}
        </Typography>
        <RoundStateChip state={round.state} />
      </Stack>
      {round.missing.length > 0 && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          Not yet observed: {round.missing.join(', ')}
        </Typography>
      )}
      {round.non_qualifying.length > 0 && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          Observed but not meeting the rule: {round.non_qualifying.join(', ')}
        </Typography>
      )}
      <Stack component="ul" spacing={1} sx={{ p: 0, mt: 2 }} aria-label="Checkpoint observations">
        {round.observations.map((o) => (
          <Paper key={o.id} component="li" variant="outlined" sx={{ p: 1.5, listStyle: 'none' }}>
            <Typography sx={{ fontWeight: 500 }} aria-label={`Checkpoint ${o.checkpoint}`}>
              {o.checkpoint}
            </Typography>
            <Typography variant="caption" color="text.secondary" component="p">
              Captured {formatSecurityOpsTime(o.captured_at)} - received{' '}
              {formatSecurityOpsTime(o.synced_at)}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', gap: 1 }}>
              {!o.location_present && (
                <Chip
                  size="small"
                  icon={<LocationOffOutlinedIcon fontSize="small" />}
                  label="No location"
                />
              )}
              {o.late && (
                <Chip size="small" icon={<ScheduleOutlinedIcon fontSize="small" />} label="Late" />
              )}
              <Chip
                size="small"
                variant="outlined"
                label={o.status === 'issue' ? 'Issue noted' : 'No issue noted'}
              />
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}

function AssignmentRow({
  assignment,
  open,
  onToggle,
}: {
  assignment: SecurityRoundAssignment;
  open: boolean;
  onToggle: () => void;
}) {
  const required = checkpointLabels(assignment.required_checkpoints);
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
      <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: '1 1 240px' }}>
          <Typography sx={{ fontWeight: 600 }}>
            {formatSecurityOpsTime(assignment.window_start)} to{' '}
            {formatSecurityOpsTime(assignment.window_end)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {required.length} required checkpoint(s): {required.join(', ') || '-'}
          </Typography>
        </Box>
        <Button variant="outlined" onClick={onToggle} aria-expanded={open} sx={{ minHeight: 48 }}>
          {open ? 'Hide observations' : 'Show observations'}
        </Button>
      </Stack>
      {open && <RoundDetail roundId={assignment.round_id} />}
    </Paper>
  );
}

export default function SecurityRoundsOverview() {
  const list = useSecurityRoundAssignments();
  const [openRound, setOpenRound] = useState<string | null>(null);
  const assignments = list.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <SecurityOpsPage
      title="Rounds overview"
      description="Assigned rounds with the server-computed checkpoint count. Officers record observations on the mobile app."
      errors={[list.error]}
    >
      {list.isLoading ? (
        <SecurityOpsLoading label="Loading rounds" />
      ) : list.error ? (
        <SecurityOpsRefusal
          title="Could not load"
          error={list.error}
          onRetry={() => void list.refetch()}
        />
      ) : assignments.length === 0 ? (
        <SecurityOpsEmpty text={SECURITY_OPS_UI_COPY.noRoundsToday} />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {assignments.map((a) => (
            <AssignmentRow
              key={a.id}
              assignment={a}
              open={openRound === a.round_id}
              onToggle={() => setOpenRound((cur) => (cur === a.round_id ? null : a.round_id))}
            />
          ))}
        </Stack>
      )}
      <SecurityOpsLoadMore
        hasMore={!!list.hasNextPage}
        loading={list.isFetchingNextPage}
        onMore={() => void list.fetchNextPage()}
      />
    </SecurityOpsPage>
  );
}
