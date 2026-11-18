/**
 * Per-learner outcome table (FR-001): one independent outcome per item, its
 * plain reason, Fix-and-add-again for retryable codes and Correct-or-appeal
 * (FR-005, appends; the original outcome stays visible). Paged 25/50/100.
 */
import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  LEARNER_BATCH_PAGE_SIZES,
  LEARNER_BATCH_RETRYABLE_CODES,
  listLearnerBatchItems,
  type LearnerBatchItem,
  type LearnerBatchPageSize,
  type LearnerBatchSummary,
} from '@/lib/api/learner-batches';
import { classifyLearnerBatchError } from './roster-batch-session';
import { RosterBatchOutcomeChip } from './RosterBatchOutcomeChip';
import { SUPERSEDING_OUTCOME_LABELS } from './RosterBatchSupersedeDialog';
import { useRosterBatchReason, type RosterBatchT } from './roster-batch.strings';

const TERMINAL_BATCH_STATES = ['committed', 'completed_with_failures', 'cancelled'];

export function isRetryableItem(item: LearnerBatchItem): boolean {
  const code = item.error_code ?? item.validation_code;
  return item.outcome !== 'pending' && item.outcome !== 'committed' && !!code && LEARNER_BATCH_RETRYABLE_CODES.includes(code);
}

export function isSupersedableItem(item: LearnerBatchItem, batchState: string): boolean {
  return (
    TERMINAL_BATCH_STATES.includes(batchState) &&
    item.outcome !== 'pending' &&
    item.superseding_outcome !== 'withdrawn'
  );
}

interface Props {
  summary: LearnerBatchSummary;
  online: boolean;
  t: RosterBatchT;
  onRetry: (item: LearnerBatchItem) => void;
  onSupersede: (item: LearnerBatchItem) => void;
  /** Bumped after a supersession so the appended outcome is re-read. */
  revision?: number;
}

const actionSx = { minBlockSize: 48, minInlineSize: 48, whiteSpace: 'nowrap' } as const;

export function RosterBatchOutcomeTable({ summary, online, t, onRetry, onSupersede, revision = 0 }: Props) {
  const reasonOf = useRosterBatchReason();
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState<LearnerBatchPageSize>(25);
  const version = `${summary.state}:${summary.next_item_index}:${summary.counts.pending}:${summary.counts.committed}`;
  const items = useQuery({
    queryKey: ['feature96-learner-batch-items', summary.batch_id, page, limit, version, revision],
    queryFn: () => listLearnerBatchItems(summary.batch_id, page, limit),
    placeholderData: keepPreviousData,
    enabled: online,
    retry: false,
  });
  const ready = summary.state === 'validated';
  const supersedeAllowed = TERMINAL_BATCH_STATES.includes(summary.state);

  if (items.isPending) {
    return (
      <Stack spacing={1} aria-busy="true" aria-label={t('tableLabel')}>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} variant="rectangular" height={48} />
        ))}
      </Stack>
    );
  }
  if (items.isError) {
    const err = classifyLearnerBatchError(items.error);
    return (
      <Alert severity="error" role="alert">
        {t('errorTitle')}. {err.code ? t('errorCode', { code: err.code }) : null}
      </Alert>
    );
  }

  const rows = items.data?.data ?? [];
  return (
    <Box>
      <TableContainer sx={{ overflowX: 'auto', maxInlineSize: '100%' }}>
        <Table size="small" aria-label={t('tableLabel')}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">{t('colRow')}</TableCell>
              <TableCell scope="col">{t('colLearnerNumber')}</TableCell>
              <TableCell scope="col">{t('colFirstName')}</TableCell>
              <TableCell scope="col">{t('colLastName')}</TableCell>
              <TableCell scope="col">{t('colOutcome')}</TableCell>
              <TableCell scope="col">{t('colReason')}</TableCell>
              <TableCell scope="col">{t('colActions')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((item) => {
              const code = item.error_code ?? item.validation_code;
              const superseded = item.superseding_outcome
                ? SUPERSEDING_OUTCOME_LABELS[item.superseding_outcome as keyof typeof SUPERSEDING_OUTCOME_LABELS]
                : undefined;
              return (
                <TableRow key={item.item_index} data-testid={`roster-outcome-row-${item.item_index}`}>
                  <TableCell>{item.item_index + 1}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>{item.learner_number}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere', minInlineSize: 96 }}>{item.first_name}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere', minInlineSize: 96 }}>{item.last_name}</TableCell>
                  <TableCell>
                    <Stack spacing={0.5} alignItems="flex-start">
                      <RosterBatchOutcomeChip outcome={item.outcome} ready={ready} t={t} />
                      {item.superseding_outcome && (
                        <Typography variant="caption" color="text.secondary">
                          {t('supersededPrefix', { outcome: superseded ? t(superseded) : item.superseding_outcome })}
                        </Typography>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell sx={{ minInlineSize: 200 }}>
                    <Typography variant="body2">{reasonOf(code)}</Typography>
                    {code && (
                      <Typography variant="caption" color="text.secondary" component="div">
                        {t('errorCode', { code })}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                      {isRetryableItem(item) && (
                        <Button
                          size="small"
                          sx={actionSx}
                          onClick={() => onRetry(item)}
                          aria-label={t('retryAria', { number: item.learner_number })}
                        >
                          {t('retry')}
                        </Button>
                      )}
                      {supersedeAllowed && isSupersedableItem(item, summary.state) && (
                        <Button
                          size="small"
                          sx={actionSx}
                          disabled={!online}
                          onClick={() => onSupersede(item)}
                          aria-label={t('supersedeAria', { number: item.learner_number })}
                        >
                          {t('supersede')}
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={summary.total_items}
        page={page}
        onPageChange={(_, next) => setPage(next)}
        rowsPerPage={limit}
        rowsPerPageOptions={[...LEARNER_BATCH_PAGE_SIZES]}
        onRowsPerPageChange={(e) => {
          setLimit(Number(e.target.value) as LearnerBatchPageSize);
          setPage(0);
        }}
        labelRowsPerPage={t('rowsPerPage')}
        sx={{ '& .MuiTablePagination-actions button': { minInlineSize: 48, minBlockSize: 48 } }}
      />
    </Box>
  );
}
