/**
 * Standing, probation and discontinuation decisions (FR-008, US-84.7).
 * Shows each recorded decision with its rule version, evidence summary,
 * support interval and appeal window. The screen never computes a standing
 * from a GPA or any threshold: it only lists decisions the backend recorded
 * under an approved rule. Write buttons appear only when the backend's page
 * actions grant them: decide (standing/probation) and discontinue are
 * separate authorities, and a correction supersedes the current version.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  classifyFailure,
  fetchProgressionDecisions,
  type DecisionFilters,
  type ProgressionDecision,
} from './progression-api';
import {
  DeniedState,
  EmptyState,
  LoadingRows,
  RetryError,
  StatusChip,
} from './ProgressionStates';
import { formatDay, formatInstant } from './ProgressionStates.helpers';
import { StandingDecisionDialog, type StandingMode } from './StandingDecisionDialog';

interface WriteTarget {
  mode: StandingMode;
  correcting: ProgressionDecision | null;
}

/** Low data: never refetch on a timer or focus; staff refresh explicitly. */
const MIN_REFRESH_MS = 60_000;

function DecisionRow({ row, onCorrect }: { row: ProgressionDecision; onCorrect?: () => void }) {
  const evidence = row.evidence_summary;
  return (
    <TableRow hover>
      <TableCell>{row.learner_ref}</TableCell>
      <TableCell>
        <Stack spacing={0.5} alignItems="flex-start">
          <StatusChip family="kind" value={row.kind} />
          <Typography variant="body2">Outcome: {row.outcome_code}</Typography>
        </Stack>
      </TableCell>
      <TableCell>
        <Typography variant="body2">
          Rule version {row.rule_version_no ?? 'unknown'}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Calculation {row.calculation_version}
        </Typography>
      </TableCell>
      <TableCell>
        <Typography variant="body2">
          Value: {evidence.calculated_value ?? 'Not recorded'}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Source: {evidence.source_ref ?? 'Not recorded'}
        </Typography>
      </TableCell>
      <TableCell>
        {row.support_start || row.support_end
          ? `${formatDay(row.support_start)} to ${formatDay(row.support_end)}`
          : 'No support interval'}
      </TableCell>
      <TableCell>
        <Stack spacing={0.5} alignItems="flex-start">
          <StatusChip family="appeal" value={row.appeal_state} />
          <Typography variant="caption">Until {formatInstant(row.appeal_until)}</Typography>
          <Typography variant="caption" color="text.secondary">
            Notice {row.notice_ref}
          </Typography>
        </Stack>
      </TableCell>
      <TableCell>
        <Stack spacing={0.5} alignItems="flex-start">
          <StatusChip family="lineage" value={row.status} />
          <Typography variant="caption">Version {row.version_no}</Typography>
        </Stack>
      </TableCell>
      <TableCell>{formatInstant(row.decided_at)}</TableCell>
      <TableCell>
        {onCorrect ? (
          <Button
            size="small"
            variant="outlined"
            onClick={onCorrect}
            aria-label={`Correct ${row.kind.toLowerCase()} decision for ${row.learner_ref}, version ${row.version_no}`}
          >
            Correct
          </Button>
        ) : (
          <Typography variant="caption" color="text.secondary">
            None
          </Typography>
        )}
      </TableCell>
    </TableRow>
  );
}

export function StandingDecisionTable({ organizationId }: { organizationId: string }) {
  const [draft, setDraft] = useState<DecisionFilters>({});
  const [filters, setFilters] = useState<DecisionFilters>({});
  const [target, setTarget] = useState<WriteTarget | null>(null);

  const query = useInfiniteQuery({
    queryKey: ['tertiary-progression-decisions', organizationId, filters],
    queryFn: ({ pageParam }) =>
      fetchProgressionDecisions(organizationId, filters, pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    retry: (count, error) => classifyFailure(error) === 'error' && count < 2,
  });

  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  const actions = query.data?.pages[0]?.actions ?? { decide: false, discontinue: false };

  /** A correction needs the same authority as the original kind. */
  function correctionFor(row: ProgressionDecision): (() => void) | undefined {
    if (row.status !== 'CURRENT') return undefined;
    const mode: StandingMode | null =
      row.kind === 'DISCONTINUATION'
        ? actions.discontinue ? 'discontinue' : null
        : actions.decide ? 'decide' : null;
    return mode ? () => setTarget({ mode, correcting: row }) : undefined;
  }

  function applyFilters(event: FormEvent) {
    event.preventDefault();
    setFilters({
      learner_ref: draft.learner_ref?.trim() || undefined,
      kind: draft.kind || undefined,
      status: draft.status || undefined,
    });
  }

  let body: ReactNode;
  if (query.isPending) {
    body = <LoadingRows label="Loading standing decisions" />;
  } else if (query.isError) {
    body =
      classifyFailure(query.error) === 'denied' ? (
        <DeniedState message="You do not hold a progression decision capability for this school." />
      ) : (
        <RetryError
          message="Standing decisions could not be loaded."
          onRetry={() => void query.refetch()}
        />
      );
  } else if (rows.length === 0 && !query.hasNextPage) {
    body = <EmptyState message="No standing decisions recorded." />;
  } else {
    body = (
      <TableContainer>
        <Table size="small" aria-label="Standing decisions">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Learner</TableCell>
              <TableCell scope="col">Decision</TableCell>
              <TableCell scope="col">Rule</TableCell>
              <TableCell scope="col">Evidence summary</TableCell>
              <TableCell scope="col">Support interval</TableCell>
              <TableCell scope="col">Appeal</TableCell>
              <TableCell scope="col">Version</TableCell>
              <TableCell scope="col">Decided</TableCell>
              <TableCell scope="col">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <DecisionRow key={row.id} row={row} onCorrect={correctionFor(row)} />
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  return (
    <Box component="section" aria-labelledby="standing-decisions-heading">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Typography id="standing-decisions-heading" variant="h6" component="h2">
          Standing decisions
        </Typography>
        <Stack direction="row" spacing={1}>
          {actions.decide && (
            <Button variant="contained" onClick={() => setTarget({ mode: 'decide', correcting: null })}>
              Record standing decision
            </Button>
          )}
          {actions.discontinue && (
            <Button
              variant="outlined"
              color="error"
              onClick={() => setTarget({ mode: 'discontinue', correcting: null })}
            >
              Record discontinuation
            </Button>
          )}
        </Stack>
      </Stack>
      <Box component="form" onSubmit={applyFilters} sx={{ mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            size="small"
            label="Learner reference"
            value={draft.learner_ref ?? ''}
            onChange={(e) => setDraft({ ...draft, learner_ref: e.target.value })}
            inputProps={{ maxLength: 128 }}
          />
          <TextField
            select
            size="small"
            label="Decision kind"
            value={draft.kind ?? ''}
            onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All kinds</MenuItem>
            <MenuItem value="STANDING">Standing</MenuItem>
            <MenuItem value="PROBATION">Probation</MenuItem>
            <MenuItem value="DISCONTINUATION">Discontinuation</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Version"
            value={draft.status ?? ''}
            onChange={(e) => setDraft({ ...draft, status: e.target.value })}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All versions</MenuItem>
            <MenuItem value="CURRENT">Current</MenuItem>
            <MenuItem value="SUPERSEDED">Superseded</MenuItem>
          </TextField>
          <Button type="submit" variant="outlined">
            Apply filters
          </Button>
          <Button
            variant="text"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Refresh
          </Button>
        </Stack>
      </Box>
      {body}
      {query.hasNextPage && (
        <Button
          sx={{ mt: 2 }}
          variant="outlined"
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          {query.isFetchingNextPage ? 'Loading more' : 'Load more decisions'}
        </Button>
      )}
      {target && (
        <StandingDecisionDialog
          key={`${target.mode}-${target.correcting?.id ?? 'new'}`}
          organizationId={organizationId}
          mode={target.mode}
          correcting={target.correcting}
          open
          onClose={() => setTarget(null)}
        />
      )}
    </Box>
  );
}
