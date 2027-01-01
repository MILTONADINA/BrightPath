/**
 * The acts one person may take on one waiting draft. Another person publishes
 * or rejects it; its author withdraws it; an out of date draft is only withdrawn.
 */
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import {
  endDraft,
  publishDraft,
  type AuthorityDraft,
  type DraftFamily,
} from './authorityDraftsApi';
import { DraftWriteFailure } from './draftFeedback';

const TARGET = { minHeight: 48, justifySelf: 'start' } as const;

function note(draft: AuthorityDraft): string | null {
  if (!draft.current) return 'Out of date: a newer draft or version exists.';
  if (draft.authored_by_caller) return 'You drafted this. Another person publishes it.';
  return null;
}

export function DraftActions({
  family,
  organizationId,
  draft,
}: {
  family: DraftFamily;
  organizationId: string;
  draft: AuthorityDraft;
}) {
  const client = useQueryClient();
  const [ending, setEnding] = useState(false);
  const [reason, setReason] = useState('');
  const onSettled = () => client.invalidateQueries({ queryKey: ['authority-rules'] });
  const outcome = draft.authored_by_caller ? 'withdrawn' : 'rejected';
  const publish = useMutation({
    mutationFn: () => publishDraft(family, draft, organizationId),
    onSettled,
  });
  const end = useMutation({
    mutationFn: () => endDraft(family, draft, organizationId, outcome, reason),
    onSuccess: () => setEnding(false),
    onSettled,
  });
  const mayPublish = draft.current && !draft.authored_by_caller;
  const mayEnd = draft.authored_by_caller || draft.current;
  const said = note(draft);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    end.mutate();
  };

  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {said && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <InfoOutlinedIcon fontSize="small" aria-hidden />
          <Typography variant="body2">{said}</Typography>
        </Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {mayPublish && (
          <Button
            variant="outlined"
            aria-label={`Publish ${draft.subject_name}`}
            disabled={publish.isPending}
            onClick={() => publish.mutate()}
            sx={TARGET}
          >
            Publish
          </Button>
        )}
        {mayEnd && !ending && (
          <Button
            aria-label={`${draft.authored_by_caller ? 'Withdraw' : 'Reject'} ${draft.subject_name}`}
            onClick={() => setEnding(true)}
            sx={TARGET}
          >
            {draft.authored_by_caller ? 'Withdraw' : 'Reject'}
          </Button>
        )}
      </Box>
      {mayEnd && ending && (
        <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 1 }}>
          <TextField
            required
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={end.isPending || reason.trim() === ''}
            sx={TARGET}
          >
            {draft.authored_by_caller ? 'Confirm withdrawal' : 'Confirm rejection'}
          </Button>
        </Box>
      )}
      <DraftWriteFailure error={publish.error ?? end.error} />
    </Box>
  );
}
