/** The decision history rows. Status is words, never colour alone. */
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { AssignmentRow } from '@/lib/api/duty-assignments';
import { CAPABILITY_LABELS } from './duty-assignment-model';

const day = (value: string) => value.slice(0, 10);

function describe(row: AssignmentRow) {
  const who = row.who_name ?? 'Name not recorded';
  const where = row.dormitory_id
    ? `${row.where_name ?? 'Dormitory'}, ${CAPABILITY_LABELS[row.capability ?? ''] ?? 'duty'}`
    : `${row.kind ?? 'assignment'} ${row.where_name ?? '(name not recorded)'}`;
  return `${who}: ${where}`;
}

export function AssignmentHistory({
  rows,
  onAct,
}: {
  rows: AssignmentRow[];
  onAct: (row: AssignmentRow, action: 'CORRECT' | 'REVOKE') => void;
}) {
  if (rows.length === 0) return <Typography color="text.secondary">No decisions yet.</Typography>;
  return (
    <List disablePadding>
      {rows.map((row) => (
        <ListItem key={row.id} divider disableGutters sx={{ flexWrap: 'wrap', gap: 1 }}>
          <ListItemText
            primary={describe(row)}
            secondary={`From ${day(row.effective_from)}${row.effective_to ? ` to ${day(row.effective_to)}` : ''}${
              row.ending_at ? `. Ending recorded for ${day(row.ending_at)}` : ''
            }${row.prior_id ? '. Replaces an earlier decision' : ''}`}
          />
          {row.ending_at ? null : (
            <Stack direction="row" spacing={1}>
              <Button onClick={() => onAct(row, 'CORRECT')} sx={{ minHeight: 48 }}>Correct</Button>
              <Button onClick={() => onAct(row, 'REVOKE')} sx={{ minHeight: 48 }}>End</Button>
            </Stack>
          )}
        </ListItem>
      ))}
    </List>
  );
}
