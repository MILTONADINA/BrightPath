import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { addPolicyReference, REFERENCE_KINDS, type ReferenceKind } from '@/lib/api/learner-membership/policy-references';
import { SaveFailure } from './CatalogueErrors';
import { useCatalogueIntent } from './useCatalogueIntent';
import { referencesKey } from './usePolicyReferences';
import type { useSchoolSends } from './useSchoolSends';

const KIND_LABELS: Record<ReferenceKind, string> = {
  rule: 'Rule',
  evidence: 'Evidence',
  notice: 'Notice to families',
  appeal: 'Appeal route',
};

interface Props {
  school: string;
  send: ReturnType<typeof useSchoolSends>;
}

/** Adds one reference of the acting school. A mistake is replaced by adding another. */
export function NewPolicyReference({ school, send }: Props) {
  const queryClient = useQueryClient();
  const intent = useCatalogueIntent();
  const [kind, setKind] = useState<ReferenceKind>('rule');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const content = { kind, title: title.trim(), body: body.trim() };
  const add = useMutation({
    mutationFn: () =>
      intent(content, (intent_id) => send((signal) => addPolicyReference({ ...content, intent_id }, signal))),
    onSuccess: () => {
      setTitle('');
      setBody('');
      void queryClient.invalidateQueries({ queryKey: referencesKey(school, content.kind) });
    },
  });
  return (
    <Stack spacing={2} component="section" aria-label="New reference">
      <Typography variant="h6" component="h2">New reference</Typography>
      <Typography variant="body2">
        Record the rule, evidence, notice or appeal route your policy relies on. It cannot be changed later; add another to replace it.
      </Typography>
      <TextField select label="Kind" value={kind} onChange={(event) => setKind(event.target.value as ReferenceKind)}>
        {REFERENCE_KINDS.map((one) => <MenuItem key={one} value={one}>{KIND_LABELS[one]}</MenuItem>)}
      </TextField>
      <TextField label="Title" value={title} slotProps={{ htmlInput: { maxLength: 120 } }} onChange={(event) => setTitle(event.target.value)} />
      <TextField
        multiline
        minRows={2}
        label="What it says, or where the school keeps it"
        value={body}
        slotProps={{ htmlInput: { maxLength: 1000 } }}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button
        variant="outlined"
        sx={{ minHeight: 48, alignSelf: 'flex-start' }}
        disabled={!content.title || !content.body || add.isPending}
        onClick={() => add.mutate()}
      >
        Add reference
      </Button>
      <SaveFailure error={add.error} />
    </Stack>
  );
}
