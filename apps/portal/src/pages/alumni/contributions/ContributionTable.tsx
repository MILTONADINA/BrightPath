/**
 * Server-paged table of one contribution family (feature 44, US-44.1/44.3).
 *
 * Keyset pages of at most 100 (default 25) from GET /alumni/contributions.
 * There is no combined "Completed" column: each row shows its own family's
 * state chip and the five instants separately. Money rows show only what the
 * finance settlement proves; a legacy typed amount is "Unverified (no
 * settlement)" and nothing here is ever summed into a total.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAlumniContributionPage } from '@/hooks/queries/useAlumniContributions';
import { classifyContributionError } from '@/lib/api/alumni-contribution-errors';
import {
  CONTRIBUTION_PAGE_SIZE,
  type ContributionFamily,
  type ContributionItem,
} from '@/lib/api/alumni-contributions';
import { isLegacyUnverified, LEGACY_ROW_COPY, type ContributionTab } from './contribution-labels';
import { ContributionStateChip } from './ContributionStateChip';
import { ContributionInstants } from './ContributionInstants';
import { ContributionRowActions, type ContributionAction } from './ContributionRowActions';
import { TARGET_SX } from './ContributionDialogShell';
import {
  ContributionListDegraded,
  ContributionListDenied,
  ContributionListEmpty,
  ContributionListError,
  ContributionListLoading,
  ContributionListOffline,
  ContributionStaleNotice,
} from './ContributionListStates';

export function contributionRowId(itemId: string): string {
  return `contribution-row-${itemId}`;
}

function MoneyCell({ item }: { item: ContributionItem }) {
  if (isLegacyUnverified(item) || !item.finance_settlement_id) {
    return (
      <Stack spacing={0.5} data-testid="money-unverified">
        <ContributionStateChip family="LEGACY_UNVERIFIED" state="LEGACY_UNVERIFIED" />
        <Typography variant="body2" color="text.secondary">{LEGACY_ROW_COPY}</Typography>
      </Stack>
    );
  }
  return (
    <Stack spacing={0.5} data-testid="money-settled">
      <ContributionStateChip family="finance" state={item.state} />
      {/* TODO(open-question): no portal route shows one finance settlement, so
          the reference is text, not a link; and the read contract carries no
          amount, so no figure is shown here (the amount lives in the ledger). */}
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        From settlement {item.finance_settlement_id}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        The exact amount and currency are those of the finance settlement.
      </Typography>
    </Stack>
  );
}

export interface ContributionTableProps {
  tab: ContributionTab;
  family: ContributionFamily;
  caption: string;
  emptyCause: string;
  canAct: boolean;
  alumniName: (alumniId: string) => string;
  onAction: (action: ContributionAction, item: ContributionItem) => void;
}

export function ContributionTable(props: ContributionTableProps) {
  const { tab, family, caption, emptyCause, canAct, alumniName, onAction } = props;
  const online = useOnlineStatus();
  // Keyset cursor stack: index 0 is the first page (no `after`).
  const [cursors, setCursors] = useState<Array<string | undefined>>([undefined]);
  const page = cursors.length - 1;
  const query = useAlumniContributionPage({ family, after: cursors[page], limit: CONTRIBUTION_PAGE_SIZE });

  if (query.isLoading && online) return <ContributionListLoading />;
  if (!query.data) {
    if (!online) return <ContributionListOffline />;
    if (query.isError) {
      const classified = classifyContributionError(query.error);
      if (classified.kind === 'denied') return <ContributionListDenied />;
      // FR-006: provider degradation is its own state, never an empty list or a generic failure.
      if (classified.kind === 'unavailable' || classified.code === 'PROVIDER.SERVICE.DEGRADED') {
        return <ContributionListDegraded />;
      }
      return <ContributionListError onRetry={() => void query.refetch()} />;
    }
    return <ContributionListLoading />;
  }

  const stale = query.isError || !online;
  const { items, next_cursor: nextCursor } = query.data;
  const showActions = canAct && items.length > 0;

  return (
    <Stack spacing={2}>
      {stale && <ContributionStaleNotice confirmedAt={query.dataUpdatedAt} online={online} />}
      {items.length === 0 ? (
        <ContributionListEmpty cause={emptyCause} />
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table aria-label={caption} size="small">
            <caption style={{ captionSide: 'top', textAlign: 'start' }}>{caption}</caption>
            <TableHead sx={{ display: { xs: 'none', sm: 'table-header-group' } }}>
              <TableRow>
                <TableCell scope="col">Alumnus</TableCell>
                <TableCell scope="col">{tab === 'money' ? 'Finance evidence' : 'State'}</TableCell>
                <TableCell scope="col">Event times (school-local)</TableCell>
                {showActions && <TableCell scope="col">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow
                  key={item.id}
                  id={contributionRowId(item.id)}
                  tabIndex={-1}
                  data-family={item.family}
                  sx={{ '& > td': { display: { xs: 'block', sm: 'table-cell' }, verticalAlign: 'top' } }}
                >
                  <TableCell sx={{ overflowWrap: 'anywhere', minWidth: 160 }}>
                    {alumniName(item.alumni_id)}
                  </TableCell>
                  <TableCell>
                    {tab === 'money' ? <MoneyCell item={item} /> : <ContributionStateChip family={item.family} state={item.state} />}
                  </TableCell>
                  <TableCell>
                    <ContributionInstants instants={item.instants} />
                  </TableCell>
                  {showActions && (
                    <TableCell>
                      {online ? (
                        <ContributionRowActions
                          item={item}
                          tab={tab}
                          alumniName={alumniName(item.alumni_id)}
                          onAction={onAction}
                        />
                      ) : (
                        <Typography variant="body2" color="text.secondary">Connection needed</Typography>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        {page > 0 && (
          <Button onClick={() => setCursors((stack) => stack.slice(0, -1))} sx={TARGET_SX}>
            Previous page
          </Button>
        )}
        {nextCursor && (
          <Button onClick={() => setCursors((stack) => [...stack, nextCursor])} sx={TARGET_SX} disabled={!online}>
            Next page
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
