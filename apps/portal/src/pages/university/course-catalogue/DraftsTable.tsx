/** Open drafts. The drafter edits them; a different person publishes them. */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { DraftView } from '@/lib/api/university/course-catalogue';

interface Props {
  drafts: readonly DraftView[];
  mayDraft: boolean;
  mayPublish: boolean;
  busy: boolean;
  onEdit: (draft: DraftView) => void;
  onPublish: (draft: DraftView) => void;
  onDiscard: (draft: DraftView) => void;
}

export function DraftsTable({ drafts, mayDraft, mayPublish, busy, onEdit, onPublish, onDiscard }: Props) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table aria-label="Course drafts">
        <TableHead>
          <TableRow>
            {['Code', 'Name', 'Version', 'Credits', 'Actions'].map((column) => (
              <TableCell key={column}>{column}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {drafts.map((draft) => (
            <TableRow key={draft.id}>
              <TableCell>{draft.code}</TableCell>
              <TableCell>{draft.name}</TableCell>
              <TableCell>v{draft.version}</TableCell>
              <TableCell>{draft.credits}</TableCell>
              <TableCell>
                {mayDraft && (
                  <Button onClick={() => onEdit(draft)} disabled={busy} sx={{ minHeight: 48 }}
                    aria-label={`Edit draft ${draft.code}`}>Edit</Button>
                )}
                {mayDraft && draft.written_by_me && draft.version === 1 && (
                  <Button color="warning" onClick={() => onDiscard(draft)} disabled={busy}
                    sx={{ minHeight: 48 }} aria-label={`Discard draft ${draft.code}`}>Discard</Button>
                )}
                {mayPublish && !draft.written_by_me && (
                  <Button variant="outlined" onClick={() => onPublish(draft)} disabled={busy}
                    sx={{ minHeight: 48 }} aria-label={`Publish ${draft.code}`}>Publish</Button>
                )}
                {mayPublish && draft.written_by_me && (
                  <Typography variant="body2">You wrote this draft. Another person publishes it.</Typography>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
