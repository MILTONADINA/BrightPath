import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { draftNotice, readAudiences, writeFailure, type NoticeDraft } from './bulk-notices-api';
import { LoadFailure } from './NoticeList';

const targetSx = { minBlockSize: 48 } as const;
const EMPTY = { class_id: '', title: '', body: '' };

export function DraftNoticeForm() {
  const client = useQueryClient();
  const [fields, setFields] = useState(EMPTY);
  // One intent per content: kept for a retry, replaced when the content changes.
  const intent = useRef<string | null>(null);
  const audiences = useInfiniteQuery({
    queryKey: ['bulk-notice-audiences'],
    queryFn: ({ pageParam }) => readAudiences(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
  });
  const draft = useMutation({
    mutationFn: (input: NoticeDraft) => draftNotice(input),
    onSuccess: () => {
      intent.current = null;
      setFields(EMPTY);
      return client.invalidateQueries({ queryKey: ['bulk-notices'] });
    },
  });
  const set = (name: keyof typeof EMPTY, value: string) => {
    intent.current = null;
    setFields((current) => ({ ...current, [name]: value }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    intent.current ??= crypto.randomUUID();
    draft.mutate({ intent_id: intent.current, ...fields });
  };

  if (audiences.isError) return <LoadFailure onRetry={() => void audiences.refetch()} />;
  if (!audiences.data) return <CircularProgress aria-label="Loading classes" />;
  const classes = audiences.data.pages.flatMap((page) => page.items);
  const complete = fields.class_id && fields.title.trim() && fields.body.trim();

  return (
    <Stack component="form" spacing={2} onSubmit={submit}>
      <TextField select label="Class" value={fields.class_id} onChange={(e) => set('class_id', e.target.value)}>
        {classes.map((item) => (
          <MenuItem key={item.class_id} value={item.class_id} sx={targetSx}>{item.class_name}</MenuItem>
        ))}
      </TextField>
      {audiences.hasNextPage && (
        <Button onClick={() => void audiences.fetchNextPage()} sx={targetSx}>More classes</Button>
      )}
      <TextField
        label="Title"
        value={fields.title}
        onChange={(e) => set('title', e.target.value)}
        slotProps={{ htmlInput: { maxLength: 120 } }}
      />
      <TextField
        label="Message"
        multiline
        minRows={3}
        value={fields.body}
        onChange={(e) => set('body', e.target.value)}
        slotProps={{ htmlInput: { maxLength: 1000 } }}
      />
      {draft.isError && <Alert severity="error" role="alert">{writeFailure(draft.error)}</Alert>}
      {draft.isSuccess && <Alert severity="success" role="status">Saved. A second person must approve it.</Alert>}
      <Button type="submit" variant="contained" sx={targetSx} disabled={!complete || draft.isPending}>
        Send for approval
      </Button>
    </Stack>
  );
}
