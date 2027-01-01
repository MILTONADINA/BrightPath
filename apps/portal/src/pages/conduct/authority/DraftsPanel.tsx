/** Drafts waiting for a second person (feature 60 FR-028 / FR-029). */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { approveDraft, fetchDrafts, type DraftKind } from '@/lib/api/disciplinary/conduct-authority';
import { AssignmentList } from './AssignmentList';
import { DraftDialog } from './DraftDialog';

export function DraftsPanel({ schoolId, kind }: { schoolId: string; kind: DraftKind }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  return (
    <>
      <Typography component="h2" variant="h6">
        Waiting for a second person
      </Typography>
      <Button variant="contained" sx={{ justifySelf: 'start', minBlockSize: 48 }} onClick={() => setOpen(true)}>
        New draft
      </Button>
      <AssignmentList
        queryKey={['conduct-drafts', schoolId, kind]}
        fetchPage={(after) => fetchDrafts(schoolId, kind, after)}
        empty="No drafts waiting."
        act={{
          label: 'Approve',
          allowed: (row) => row.may_decide,
          run: (row, body) => approveDraft(schoolId, row.id, body),
        }}
      />
      {open && (
        <DraftDialog
          schoolId={schoolId}
          kind={kind}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            void client.invalidateQueries();
          }}
        />
      )}
    </>
  );
}
