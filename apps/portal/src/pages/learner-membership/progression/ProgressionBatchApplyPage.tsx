/**
 * Batch apply (FR-010, FR-013; US-22.5). Lists only decisions a person already approved for
 * batch application, lets staff review the selection, then applies it. Each item carries a
 * stable `item_intent_id` held in memory while its outcome is unknown; a lost answer is
 * retried online under the same batch and item identities. There is no invoice option:
 * fees for a new period are a separate finance command. Keyboard-complete: every row is a
 * labelled native checkbox and every step is a button.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  PROGRESSION_BATCH_MAX,
  PROGRESSION_PAGE_DEFAULT,
  createProgressionBatch,
  listProgressionDecisions,
  type ProgressionBatchItemBody,
  type ProgressionDecision,
} from '@/lib/api/learner-membership/progression';
import {
  BATCH_APPROVED_ONLY_NOTICE, BATCH_NO_INVOICE_NOTICE, decisionKindLabel, formatSchoolDate, PROGRESSION_ROUTES,
} from '../progression-copy';
import { classifyProgressionError, offlineFailure, type ProgressionFailure } from '../progression-errors';
import { createBatchIntentKeeper } from '../progression-intent';
import { ProgressionBatchOutcomeTable } from './ProgressionBatchOutcomeTable';
import {
  ProgressionActionFailure,
  ProgressionEmpty,
  ProgressionFailureView,
  ProgressionLoading,
  ProgressionOfflineBanner,
  ProgressionUnsavedNotice,
} from './ProgressionStateViews';
import { TARGET_SX, WRAP_SX } from './ProgressionStateViews.helpers';
import { useProgressionAction, useProgressionLoad } from './useProgressionRequest';

interface MorePages { rows: ProgressionDecision[]; next: string | null; complete: boolean }

export function ProgressionBatchApplyPage() {
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const first = useProgressionLoad('approved-decisions', () =>
    listProgressionDecisions({ status: 'approved', limit: PROGRESSION_PAGE_DEFAULT }),
  );
  const [more, setMore] = useState<MorePages | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreFailure, setMoreFailure] = useState<ProgressionFailure | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const batchKeeper = useRef(createBatchIntentKeeper()).current;
  const pageRef = useRef(first.data);
  const action = useProgressionAction(
    (body: { items: ProgressionBatchItemBody[] }, intentId: string) => createProgressionBatch(body.items, intentId),
  );
  const frozen = action.locked || action.status === 'sending';

  useEffect(() => {
    pageRef.current = first.data;
    setMore(null);
    setMoreFailure(null);
    setSelected([]);
  }, [first.data]);

  // Item identities live only while an outcome is unknown; an answer ends them.
  useEffect(() => {
    if (action.status === 'succeeded' || (action.status === 'failed' && !action.locked)) batchKeeper.settle();
  }, [action.status, action.locked, batchKeeper]);

  const rows = useMemo(
    () => (first.data ? [...first.data.data, ...(more?.rows ?? [])] : []),
    [first.data, more],
  );
  const next = more ? more.next : first.data?.next_cursor ?? null;
  const chosen = rows.filter((row) => selected.includes(row.id));
  const full = selected.length >= PROGRESSION_BATCH_MAX;

  const loadMore = async () => {
    if (!next || moreBusy) return;
    if (!online) return setMoreFailure(offlineFailure());
    const startedFor = pageRef.current;
    setMoreBusy(true);
    setMoreFailure(null);
    try {
      const page = await listProgressionDecisions({ status: 'approved', limit: PROGRESSION_PAGE_DEFAULT, cursor: next });
      if (pageRef.current === startedFor) {
        setMore((previous) => ({ rows: [...(previous?.rows ?? []), ...page.data], next: page.next_cursor, complete: page.complete }));
      }
    } catch (error) {
      if (pageRef.current === startedFor) setMoreFailure(classifyProgressionError(error, { mutation: false }));
    } finally {
      if (pageRef.current === startedFor) setMoreBusy(false);
    }
  };

  const toggle = (id: string) =>
    setSelected((previous) => (previous.includes(id) ? previous.filter((v) => v !== id) : full ? previous : [...previous, id]));

  const apply = () => {
    if (action.locked) return void action.retry();
    const { items } = batchKeeper.intentsFor(selected);
    void action.submit({ items });
  };

  if (action.status === 'succeeded' && action.result) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h4" component="h1">Batch applied</Typography>
        <ProgressionBatchOutcomeTable batch={action.result} />
        <Button sx={{ mt: 2, ...TARGET_SX }} variant="contained" onClick={() => { void navigate(PROGRESSION_ROUTES.batch(action.result!.id)); }}>
          Open this batch
        </Button>
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">Apply approved decisions</Typography>
      <Typography variant="body2" sx={{ mt: 1 }}>{BATCH_APPROVED_ONLY_NOTICE}</Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>{BATCH_NO_INVOICE_NOTICE}</Typography>
      <Link component={RouterLink} to={PROGRESSION_ROUTES.batches}>Earlier batches, including interrupted ones</Link>
      <Box sx={{ mt: 2 }}><ProgressionOfflineBanner online={online} /></Box>

      {first.status === 'loading' ? <ProgressionLoading label="Loading approved decisions…" /> : null}
      {first.status === 'failed' ? <ProgressionFailureView failure={first.failure} onRetry={first.reload} /> : null}
      {first.status === 'ready' && rows.length === 0 ? (
        <ProgressionEmpty title="No approved decisions waiting">
          Decisions recorded to apply later in a batch appear here once a person has approved them.
        </ProgressionEmpty>
      ) : null}

      {first.status === 'ready' && rows.length > 0 && !reviewing ? (
        <>
          <TableContainer>
            <Table size="small" aria-label="Approved decisions waiting for a batch">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox"><Box component="span" sx={{ position: 'absolute', left: -9999 }}>Select</Box></TableCell>
                  <TableCell>Decision</TableCell>
                  <TableCell>Learner reference</TableCell>
                  <TableCell>Takes effect</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const checked = selected.includes(row.id);
                  return (
                    <TableRow key={row.id} selected={checked}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={checked}
                          disabled={!checked && full}
                          onChange={() => toggle(row.id)}
                          slotProps={{ input: { 'aria-label': `Include the ${decisionKindLabel(row.kind)} decision for learner ${row.learner_id}` } }}
                        />
                      </TableCell>
                      <TableCell>{decisionKindLabel(row.kind)}</TableCell>
                      <TableCell sx={WRAP_SX}>{row.learner_id}</TableCell>
                      <TableCell>{formatSchoolDate(row.effective_from)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography role="status" variant="body2" sx={{ mt: 1 }}>
            {selected.length} selected{full ? `, the most one batch can hold (${PROGRESSION_BATCH_MAX})` : ''}.
            {next ? ' More approved decisions may exist.' : ' All approved decisions are shown.'}
          </Typography>
          {moreFailure ? <ProgressionFailureView failure={moreFailure} onRetry={() => void loadMore()} /> : null}
          <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap' }}>
            {next ? (
              <Button variant="outlined" onClick={() => void loadMore()} disabled={moreBusy || !online} sx={TARGET_SX}>
                {moreBusy ? 'Loading…' : 'Load more decisions'}
              </Button>
            ) : null}
            <Button variant="contained" disabled={selected.length === 0} onClick={() => setReviewing(true)} sx={TARGET_SX}>
              Review {selected.length} selected
            </Button>
          </Stack>
        </>
      ) : null}

      {reviewing ? (
        <Box component="section" aria-labelledby="batch-review-heading" sx={{ mt: 2 }}>
          <Typography id="batch-review-heading" variant="h6" component="h2">Review before applying</Typography>
          <Typography variant="body2">
            {chosen.length} approved decision(s) will be applied. Each one is applied on its own; if one
            needs attention the others are not changed by it.
          </Typography>
          <Box component="ul" sx={{ pl: 2 }}>
            {chosen.map((row) => (
              <Typography component="li" variant="body2" key={row.id} sx={WRAP_SX}>
                {decisionKindLabel(row.kind)} for learner {row.learner_id}, takes effect {formatSchoolDate(row.effective_from)}
              </Typography>
            ))}
          </Box>
          <Alert severity="info" role="note" sx={{ my: 1 }}>{BATCH_NO_INVOICE_NOTICE}</Alert>
          <ProgressionUnsavedNotice />
          <ProgressionActionFailure action={action} onReload={first.reload} />
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Button onClick={() => setReviewing(false)} disabled={frozen} sx={TARGET_SX}>Back to selection</Button>
            <Button variant="contained" onClick={apply} disabled={!online || action.status === 'sending'} sx={TARGET_SX}>
              {action.status === 'sending' ? 'Applying…' : action.locked ? 'Retry the same request' : `Apply ${chosen.length} decision(s)`}
            </Button>
          </Stack>
        </Box>
      ) : null}
    </Box>
  );
}

export default ProgressionBatchApplyPage;
