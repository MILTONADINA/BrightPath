/**
 * Text table for disclosed count cells (every chart has a text table; no
 * colour-only meaning). A suppressed cell carries no number: it reads
 * "Hidden (fewer than N people)" for a below-threshold cell and a
 * protection note for a complementary-suppressed cell.
 */
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { DisclosedCell } from '@/lib/api/alumni-outcomes';

/** LB-08-SUPPRESSION platform minimum; the API does not echo a higher one. */
export const PLATFORM_MIN_COHORT = 10;

export function hiddenText(cell: DisclosedCell, min = PLATFORM_MIN_COHORT): string {
  return cell.reason === 'COMPLEMENTARY'
    ? `Hidden (protects a group of fewer than ${min} people)`
    : `Hidden (fewer than ${min} people)`;
}

export function shareText(count: number | null, denominator: number | null): string {
  if (count === null || denominator === null || denominator <= 0) return 'Not shown';
  return `${Math.round((count / denominator) * 100)}%`;
}

export function CountTable({
  caption,
  keyHeader,
  cells,
  denominator,
  labelFor,
  greySuppressed = false,
}: {
  caption: string;
  keyHeader: string;
  cells: DisclosedCell[];
  denominator: number | null;
  labelFor?: (key: string) => string;
  greySuppressed?: boolean;
}) {
  return (
    <Table size="small" aria-label={caption}>
      <caption style={{ captionSide: 'top', textAlign: 'left', fontWeight: 600 }}>{caption}</caption>
      <TableHead>
        <TableRow>
          <TableCell scope="col">{keyHeader}</TableCell>
          <TableCell scope="col" align="right">People</TableCell>
          <TableCell scope="col" align="right">Share of denominator</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {cells.map((cell) => (
          <TableRow
            key={cell.key}
            data-suppressed={cell.suppressed ? 'true' : 'false'}
            sx={cell.suppressed && greySuppressed ? { bgcolor: 'action.hover', '& td, & th': { color: 'text.secondary' } } : undefined}
          >
            <TableCell component="th" scope="row">{labelFor ? labelFor(cell.key) : cell.key}</TableCell>
            <TableCell align="right">{cell.suppressed || cell.count === null ? hiddenText(cell) : cell.count}</TableCell>
            <TableCell align="right">{cell.suppressed ? 'Not shown' : shareText(cell.count, denominator)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
