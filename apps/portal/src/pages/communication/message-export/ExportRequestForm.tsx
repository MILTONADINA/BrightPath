/** Ask for an export: the conversation is picked, the reason is written. */
import { useState, type FormEvent } from 'react';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { exportErrorText, fetchExportAudiences, requestMessageExport } from '@/lib/api/comm-message-export';
import { PagedSelect } from '../dispatch/PagedSelect';
import { useDeskList } from '../dispatch/useDeskList';

/** One intent per school and content, also after an edit is undone. */
const intents = new Map<string, string>();

export function ExportRequestForm({ school }: { school: string }) {
  const [audience, setAudience] = useState('');
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const audiences = useDeskList(['export-audiences', school], (c) => fetchExportAudiences(school, c));
  const ask = useMutation({
    mutationFn: requestMessageExport,
    onSuccess: () => client.invalidateQueries({ queryKey: ['comm-dispatch-desk', 'exports', school] }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const key = JSON.stringify([school, audience, reason.trim()]);
    const intentId = intents.get(key) ?? crypto.randomUUID();
    intents.set(key, intentId);
    ask.mutate({ organization_id: school, audience_ref: audience, reason: reason.trim(), intent_id: intentId });
  }

  return (
    <Stack component="form" spacing={2} onSubmit={submit} aria-label="Ask for an export">
      <PagedSelect
        label="Conversation"
        empty="No published audience to export from."
        list={audiences}
        value={audience}
        idOf={(item) => item.id}
        textOf={(item) => `${item.conversation_title ?? 'Conversation'}: ${item.purpose.replace(/_/g, ' ')}`}
        onChange={setAudience}
      />
      <TextField
        label="Reason"
        value={reason}
        multiline
        onChange={(event) => setReason(event.target.value)}
        helperText="At least 10 characters. Another person must approve."
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      {ask.isError ? <Alert severity="error">{exportErrorText(ask.error)}</Alert> : null}
      {ask.isSuccess ? <Alert severity="success">Asked. Another person must approve it.</Alert> : null}
      <Button type="submit" variant="contained" disabled={!audience || reason.trim().length < 10 || ask.isPending}>
        Ask for export
      </Button>
    </Stack>
  );
}
