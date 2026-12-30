import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { AuditFact } from '@/lib/api/tenant-isolation-audit';
import { formatAsOf } from './ConsistencyChip.helpers';

/**
 * Feature 37 US-37.1: metadata-only audit table (no payload column exists).
 * Rows are keyed by the server id so identity is stable across pages; the
 * pager buttons stay mounted while a page loads, so keyboard focus is not
 * lost, and the page change is announced through a polite live region.
 */
export interface AuditFactsTableProps {
  rows: readonly AuditFact[];
  pageIndex: number;
  hasMore: boolean;
  busy: boolean;
  onNext: () => void;
  onPrevious: () => void;
  showTenant?: boolean;
}

export function AuditFactsTable({ rows, pageIndex, hasMore, busy, onNext, onPrevious, showTenant = false }: AuditFactsTableProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <TableContainer>
        <Table size="small" aria-label="Audit facts">
          <caption style={{ captionSide: 'top', textAlign: 'left' }}>
            Page {pageIndex + 1}: {rows.length} record(s), metadata only
          </caption>
          <TableHead>
            <TableRow>
              <TableCell scope="col">When</TableCell>
              <TableCell scope="col">Action</TableCell>
              <TableCell scope="col">Resource</TableCell>
              <TableCell scope="col">Actor</TableCell>
              {showTenant ? <TableCell scope="col">Tenant</TableCell> : <TableCell scope="col">School</TableCell>}
              <TableCell scope="col">Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} data-row-id={row.id} hover>
                <TableCell>{formatAsOf(row.created_at)}</TableCell>
                <TableCell>{row.action}</TableCell>
                <TableCell>
                  {row.resource_type}
                  {row.resource_id ? ` ${row.resource_id}` : ''}
                </TableCell>
                <TableCell>{row.user_id ?? '-'}</TableCell>
                <TableCell>{showTenant ? row.tenant_id : (row.school_id ?? '-')}</TableCell>
                <TableCell>{row.status}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Box component="nav" aria-label="Audit pages" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {/* aria-disabled, not disabled: a focused button that becomes disabled
            drops keyboard focus to <body>, so the guard lives in the handler. */}
        <Button variant="outlined" size="small" aria-disabled={pageIndex === 0 || busy} onClick={() => { if (pageIndex > 0 && !busy) onPrevious(); }}>
          Previous page
        </Button>
        <Button variant="outlined" size="small" aria-disabled={!hasMore || busy} onClick={() => { if (hasMore && !busy) onNext(); }}>
          Next page
        </Button>
        <Typography variant="body2" aria-live="polite" sx={{ color: 'text.secondary' }}>
          {busy ? 'Loading page...' : `Page ${pageIndex + 1}`}
        </Typography>
      </Box>
    </Box>
  );
}

export default AuditFactsTable;
