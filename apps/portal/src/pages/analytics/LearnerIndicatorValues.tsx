import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import type { LearnerIndicator } from '@/lib/api/analytics/learner-indicator-view';

const day = (iso: string) => iso.slice(0, 10);
const list = (items: string[]) => (items.length ? items.join(', ') : 'none');

export function LearnerIndicatorValues({ rows }: { rows: LearnerIndicator[] }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Indicator values">
        <TableHead>
          <TableRow>
            {['Indicator', 'Value', 'Sources', 'Missing or stale', 'Period', 'Computed'].map((head) => (
              <TableCell key={head}>{head}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.value_id}>
              <TableCell component="th" scope="row">
                {row.code} (version {row.version})
              </TableCell>
              <TableCell>{row.value ?? 'No data'}</TableCell>
              <TableCell>{list(row.sources)}</TableCell>
              <TableCell>{list([...row.missing, ...row.stale])}</TableCell>
              <TableCell>
                {day(row.window_start)} to {day(row.window_end)}
              </TableCell>
              <TableCell>{day(row.computed_at)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
