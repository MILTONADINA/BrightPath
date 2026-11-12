import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { AttributedReportRow, SchoolRowCount } from '@/lib/api/tenant-isolation-reports';

/**
 * Feature 37 FR-012 / US-37.4 result tables. Every row and every per-school
 * figure is attributed to its source school; money stays per row and per
 * currency exactly as the server sent it (Decimal strings, never summed).
 *
 * Open question (s37): no endpoint resolves a source organization id to a
 * display name for a network principal, so the id is shown.
 */
function detailText(detail: Record<string, unknown>): string {
  return Object.entries(detail)
    .map(([key, value]) => `${key}: ${value === null || value === undefined ? '-' : String(value)}`)
    .join('; ');
}

export function SchoolCountsTable({ schools }: { schools: readonly SchoolRowCount[] }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Records per source school">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Source school</TableCell>
            <TableCell scope="col" align="right">
              Records
            </TableCell>
            <TableCell scope="col">Totals by currency</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {schools.map((school) => (
            <TableRow key={school.source_organization_id} data-row-id={school.source_organization_id}>
              <TableCell>{school.source_organization_id}</TableCell>
              <TableCell align="right">{school.row_count}</TableCell>
              <TableCell>
                {school.totals && school.totals.length > 0
                  ? school.totals.map((t) => `${t.currency} ${t.amount}`).join(' | ')
                  : '-'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function AttributedRowsTable({ rows }: { rows: readonly AttributedReportRow[] }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Report rows">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Source school</TableCell>
            <TableCell scope="col">Currency</TableCell>
            <TableCell scope="col" align="right">
              Amount
            </TableCell>
            <TableCell scope="col">Detail</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} data-row-id={row.id}>
              <TableCell>{row.source_organization_id}</TableCell>
              <TableCell>{row.currency ?? '-'}</TableCell>
              <TableCell align="right">{row.amount ?? '-'}</TableCell>
              <TableCell>{detailText(row.detail)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
