/**
 * FR-006 fine obligations and appeals read from the server (GET
 * /library/fines/obligations and /library/fine-appeals). Each amount is the
 * exact decimal string the server sent, shown beside its own currency; amounts
 * are never added across rows or currencies. The remaining headroom is the
 * policy cap per source minus every unreleased fine on that source.
 */
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useLibraryFineAppeals, useLibraryFineObligations } from '@/hooks/useLibraryReads';
import type { LibraryFineAppealRead, LibraryFineObligation } from '@/lib/api/library/reads';
import { formatLibraryDate } from '@/lib/api/library/library-request';
import { LibraryListSection } from './LibraryListSection';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

const FINE_STATUS: Record<string, string> = {
  pending: 'Pending',
  disputed: 'Disputed: an appeal is open',
  reversed: 'Reversed',
};
const APPEAL_STATUS: Record<string, string> = {
  open: 'Open: waiting for a reviewer',
  upheld: 'Decided: fine upheld',
  reversed: 'Decided: fine reversed',
};

function Line({ children }: { children: string }) {
  return <Typography variant="body2" sx={{ display: 'block', ...LIBRARY_WRAP_SX }}>{children}</Typography>;
}

function Obligation({ row, onAppeal }: { row: LibraryFineObligation; onAppeal: (fineId: string) => void }) {
  const status = row.fine_status ? FINE_STATUS[row.fine_status] ?? row.fine_status : 'Status not returned';
  return (
    <>
      <Typography component="h3" variant="subtitle1" fontWeight={600}>{`${row.amount} ${row.currency}`}</Typography>
      <Line>{status}</Line>
      <Line>{row.source_kind === 'loss' ? 'For a recorded loss or damage' : 'For a late loan'}</Line>
      <Line>{`Remaining headroom on this source: ${row.remaining_headroom} ${row.currency}`}</Line>
      <Line>{`Policy version ${row.policy_version}`}</Line>
      <Line>{`Fine reference: ${row.fine_id}`}</Line>
      {row.fine_status === 'pending' && (
        <Button variant="outlined" sx={{ ...LIBRARY_TARGET_SX, justifySelf: 'start' }} aria-label={`Appeal fine ${row.fine_id}`} onClick={() => onAppeal(row.fine_id)}>
          Appeal this fine
        </Button>
      )}
    </>
  );
}

function Appeal({ row, onDecide }: { row: LibraryFineAppealRead; onDecide: (appealId: string) => void }) {
  return (
    <>
      <Typography component="h3" variant="subtitle1" fontWeight={600}>{APPEAL_STATUS[row.status] ?? row.status}</Typography>
      <Line>{row.currency ? `Disputed amount: ${row.disputed_amount} ${row.currency}` : `Disputed amount: ${row.disputed_amount}`}</Line>
      <Line>{`Filed on ${formatLibraryDate(row.filed_on)}`}</Line>
      <Line>
        {row.appeal_window_ends_on
          ? `Appeal window ends on ${formatLibraryDate(row.appeal_window_ends_on)}`
          : 'Appeal window end date: no published policy is bound to this fine'}
      </Line>
      {!row.timely && <Line>Filed after the appeal window. A reviewer decides whether to consider it.</Line>}
      <Line>{`Reason: ${row.reason}`}</Line>
      {row.decision_reason && <Line>{`Decision reason: ${row.decision_reason}`}</Line>}
      {row.decided_on && <Line>{`Decided on ${formatLibraryDate(row.decided_on)}`}</Line>}
      <Line>{`Appeal reference: ${row.id}`}</Line>
      {row.status === 'open' && (
        <Button variant="outlined" sx={{ ...LIBRARY_TARGET_SX, justifySelf: 'start' }} aria-label={`Decide appeal ${row.id}`} onClick={() => onDecide(row.id)}>
          Decide this appeal
        </Button>
      )}
    </>
  );
}

function Cards<T extends { id: string }>(props: { label: string; rows: T[]; render: (row: T) => ReactNode }) {
  return (
    <Box component="ul" aria-label={props.label} sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5 }}>
      {props.rows.map((row) => (
        <Paper component="li" key={row.id} variant="outlined" sx={{ p: 2, display: 'grid', gap: 0.5 }}>
          {props.render(row)}
        </Paper>
      ))}
    </Box>
  );
}

export function FineReadLists(props: { onAppeal: (fineId: string) => void; onDecide: (appealId: string) => void }) {
  const obligations = useLibraryFineObligations();
  const appeals = useLibraryFineAppeals();
  return (
    <>
      <Box component="section" aria-labelledby="fine-obligations-heading" sx={{ display: 'grid', gap: 1.5 }}>
        <Typography id="fine-obligations-heading" component="h2" variant="h6">
          Fine obligations
        </Typography>
        <LibraryListSection
          query={obligations}
          copy={{
            loading: 'Loading fine obligations',
            errorTitle: 'The fine obligations could not be loaded',
            empty: 'No fines have been assessed',
            loadMore: 'Load more fines',
            loadingMore: 'Loading more fines',
            partial: (shown, total) => `Showing ${shown} of ${total} fines.`,
          }}
        >
          {(rows) => <Cards label="Fine obligations" rows={rows} render={(row) => <Obligation row={row} onAppeal={props.onAppeal} />} />}
        </LibraryListSection>
      </Box>
      <Box component="section" aria-labelledby="fine-appeals-heading" sx={{ display: 'grid', gap: 1.5 }}>
        <Typography id="fine-appeals-heading" component="h2" variant="h6">
          Appeals
        </Typography>
        <LibraryListSection
          query={appeals}
          copy={{
            loading: 'Loading appeals',
            errorTitle: 'The appeals could not be loaded',
            empty: 'No appeals have been filed',
            loadMore: 'Load more appeals',
            loadingMore: 'Loading more appeals',
            partial: (shown, total) => `Showing ${shown} of ${total} appeals.`,
          }}
        >
          {(rows) => <Cards label="Appeals" rows={rows} render={(row) => <Appeal row={row} onDecide={props.onDecide} />} />}
        </LibraryListSection>
      </Box>
    </>
  );
}
