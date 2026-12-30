import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { CohortTotalFooter } from '@/components/exports/CohortTotalFooter';
import { ExportPageState } from '@/components/exports/ExportPageState';
import { exportPageStateFor } from '@/components/exports/ExportPageState.helpers';
import { ExportStateChip } from '@/components/exports/ExportStateChip';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useCohortExportList, useCohortExportsEnabled } from '@/hooks/useCohortExports';
import { openCohortExportRequest } from '@/lib/cohort-exports/request-intent-store';
import {
  COHORT_EXPORT_PURPOSE_LABELS,
  formatCohortExportAge,
} from '@/lib/cohort-exports/state-labels';
import type { CohortExportList } from '@/lib/cohort-exports/types';

/**
 * BPB-API-COHORT-EXPORT "Exports" list (/exports). Keyset pages of at most 100 from
 * GET /exports; the list is LIVE, so the footer shows page wording and "Live list,
 * totals may change", never a cohort total. Loading, empty, error, offline and denied
 * are distinct. Renders nothing while the cohort-export flag is off.
 */

const PAGE_SIZE = 25;
const TARGET = { minHeight: 24, minWidth: 24 } as const;

function ExportsTable({ list, rangeStart }: { list: CohortExportList; rangeStart: number }) {
  return (
    <TableContainer>
      <Table aria-label="Exports">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Purpose</TableCell>
            <TableCell scope="col">Status</TableCell>
            <TableCell scope="col">In this state</TableCell>
            <TableCell scope="col">Details</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {list.items.map((job) => (
            <TableRow key={job.id}>
              <TableCell>{COHORT_EXPORT_PURPOSE_LABELS[job.purpose]}</TableCell>
              <TableCell><ExportStateChip job={job} /></TableCell>
              <TableCell>{formatCohortExportAge(job.state_age_seconds)}</TableCell>
              <TableCell>
                <Link component={RouterLink} to={`/exports/${job.id}`} sx={{ display: 'inline-block', minHeight: 24 }}>
                  Open
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <CohortTotalFooter
        rangeStart={rangeStart}
        envelope={{
          page_count: list.page_count,
          completeness: list.completeness,
          cohort_total: list.cohort_total,
          as_of: null,
          scope_digest: list.scope_digest,
          next_cursor: list.next_cursor,
        }}
      />
    </TableContainer>
  );
}

function ExportsListContent() {
  const online = useOnlineStatus();
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const list = useCohortExportList(cursor, PAGE_SIZE);
  const requestButton = (
    <Button
      variant="contained"
      disabled={!online}
      onClick={() => openCohortExportRequest({ source: 'Exports', filters: {} })}
      sx={{ ...TARGET, mt: 2 }}
    >
      Request export
    </Button>
  );

  if (!online && !list.data) return <ExportPageState kind="offline" />;
  if (list.isLoading) return <ExportPageState kind="loading" />;
  if (list.isError || !list.data) {
    const kind = exportPageStateFor(list.error, online);
    return <ExportPageState kind={kind} error={list.error} onRetry={() => void list.refetch()} />;
  }
  if (list.data.items.length === 0 && cursors.length === 0) {
    return <ExportPageState kind="empty" emptyAction={requestButton} />;
  }
  const next = list.data.next_cursor;
  return (
    <>
      {!online && <ExportPageState kind="offline" />}
      {requestButton}
      <ExportsTable list={list.data} rangeStart={cursors.length * PAGE_SIZE + 1} />
      <Box component="nav" aria-label="Exports pages" sx={{ display: 'flex', gap: 1, mt: 1 }}>
        <Button
          onClick={() => setCursors((c) => c.slice(0, -1))}
          disabled={cursors.length === 0}
          sx={TARGET}
        >
          Previous page
        </Button>
        <Button onClick={() => next && setCursors((c) => [...c, next])} disabled={!next} sx={TARGET}>
          Next page
        </Button>
      </Box>
    </>
  );
}

export default function ExportsListPage() {
  const { enabled } = useCohortExportsEnabled();
  if (!enabled) return null;
  return (
    <Box component="section" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Exports
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Exports you requested or were confirmed to receive. Files are prepared on the server from one frozen set of records.
      </Typography>
      <ExportsListContent />
    </Box>
  );
}
