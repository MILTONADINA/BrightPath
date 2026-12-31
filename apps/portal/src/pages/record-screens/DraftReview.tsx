/**
 * What the second person reads before publishing: the whole draft, who drafted
 * it and what changes against the published version it would follow.
 */
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';

export interface ReviewRow {
  label: string;
  draft: string;
  current: string;
  changed: boolean;
}

/** One field: the values compared are the stored ones, the shown ones may be names. */
export function reviewRow(
  label: string,
  draft: string,
  current: string,
  show: (value: string) => string
): ReviewRow {
  const shown = (value: string) => (value === '' ? 'Not given' : show(value));
  return { label, draft: shown(draft), current: shown(current), changed: draft !== current };
}

/** A stored value with no list to name it from: only whether it is there. */
export const whetherSet = () => 'Set';

export function DraftReview({
  draftedBy,
  reason,
  currentVersion,
  rows,
  note,
}: {
  draftedBy: string | undefined;
  reason: string | null;
  currentVersion: number | undefined;
  rows: ReviewRow[];
  note?: string;
}) {
  const compared = currentVersion !== undefined;
  const heads = compared
    ? ['Field', `Published version ${currentVersion}`, 'This draft', 'Change']
    : ['Field', 'This draft'];
  return (
    <Box sx={{ pb: 2 }}>
      <Typography variant="body2">{`Drafted by ${draftedBy ?? 'a person with no staff record at this school'}`}</Typography>
      {reason && <Typography variant="body2">{`Reason: ${reason}`}</Typography>}
      {!compared && (
        <Typography variant="body2">No published version: this is a new record.</Typography>
      )}
      {note && <Typography variant="body2">{note}</Typography>}
      <Table size="small" aria-label="Draft content">
        <TableHead>
          <TableRow>
            {heads.map((head) => (
              <TableCell key={head} scope="col">
                {head}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.label}>
              <TableCell component="th" scope="row">
                {row.label}
              </TableCell>
              {compared && <TableCell>{row.current}</TableCell>}
              <TableCell sx={{ whiteSpace: 'pre-line' }}>{row.draft}</TableCell>
              {compared && <TableCell>{row.changed ? 'Changed' : ''}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
