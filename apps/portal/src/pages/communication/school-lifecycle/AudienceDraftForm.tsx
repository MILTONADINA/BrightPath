/** Every member and conversation is picked from a list; no id is typed. */
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { AUDIENCE_PURPOSES, fetchAudienceCandidates, type AudienceDraftValues, type AudiencePurpose } from '@/lib/api/communication/school-audiences';
import { isReleaseDisabled } from '@/lib/api/communication/school-lifecycle';
import { fetchBackendConversationPage } from '@/lib/api/conversation-pages';

interface Props {
  organizationId: string;
  busy: boolean;
  onChange: () => void;
  onSave: (values: AudienceDraftValues) => void;
}

export function AudienceDraftForm({ organizationId, busy, onChange, onSave }: Props) {
  const [purpose, setPurpose] = useState<AudiencePurpose>('guardian_messaging');
  const [conversationId, setConversationId] = useState('');
  const [locale, setLocale] = useState('en');
  const [reason, setReason] = useState('');
  const [members, setMembers] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const conversations = useQuery({ queryKey: ['audience-conversations'], queryFn: () => fetchBackendConversationPage(100), retry: false });
  const candidates = useQuery({
    queryKey: ['audience-candidates', organizationId, purpose, page],
    queryFn: () => fetchAudienceCandidates(organizationId, purpose, page), retry: false,
  });
  const complete = Boolean(conversationId && locale.trim() && reason.trim() && members.length);
  const failed = conversations.isError || candidates.isError;

  function toggle(id: string) {
    onChange();
    setMembers((previous) => (previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]));
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete) return;
    onSave({ conversation_id: conversationId, purpose, locale: locale.trim(), member_relationship_ids: members, reason: reason.trim() });
  }

  return (
    <Stack component="form" spacing={2} onSubmit={submit} aria-label="Draft an audience">
      {failed && (
        <Alert severity="error" role="alert" action={
          <Button sx={{ minHeight: 48 }} onClick={() => { void conversations.refetch(); void candidates.refetch(); }}>Retry</Button>}>
          {isReleaseDisabled(candidates.error) ? 'This is not available in your school’s release.' : 'Could not load. Try again.'}
        </Alert>
      )}
      <TextField select label="Purpose" value={purpose}
        onChange={(event) => { onChange(); setPurpose(event.target.value as AudiencePurpose); setMembers([]); setPage(1); }}>
        {AUDIENCE_PURPOSES.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
      </TextField>
      <TextField select required label="Conversation" value={conversationId}
        onChange={(event) => { onChange(); setConversationId(event.target.value); }}
        helperText={conversations.data && !conversations.data.data.length ? 'You are in no conversation yet. Start one in Messages.' : undefined}>
        {(conversations.data?.data ?? []).map((item) => (
          <MenuItem key={item.id} value={item.id}>
            {item.title || item.participants?.map((p) => p.displayName).filter(Boolean).join(', ') || new Date(item.createdAt).toLocaleString()}
          </MenuItem>
        ))}
      </TextField>
      <TextField required label="Language code" value={locale} onChange={(event) => { onChange(); setLocale(event.target.value); }} />
      <Typography>Members ({members.length} selected)</Typography>
      {candidates.isPending && <Typography role="status">Loading…</Typography>}
      {candidates.data?.total === 0 && <Typography>No current recipient link for this purpose.</Typography>}
      <FormGroup>
        {(candidates.data?.items ?? []).map((item) => (
          <FormControlLabel key={item.relationship_id} sx={{ minHeight: 48 }}
            control={<Checkbox checked={members.includes(item.relationship_id)} onChange={() => toggle(item.relationship_id)} />}
            label={`${item.guardian_name}, for ${item.learner_name}`} />
        ))}
      </FormGroup>
      {candidates.data && candidates.data.total > candidates.data.limit && (
        <Stack direction="row" spacing={1}>
          <Button sx={{ minHeight: 48 }} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous members</Button>
          <Button sx={{ minHeight: 48 }} disabled={page * candidates.data.limit >= candidates.data.total} onClick={() => setPage(page + 1)}>Next members</Button>
        </Stack>
      )}
      <TextField required multiline label="Reason" value={reason}
        onChange={(event) => { onChange(); setReason(event.target.value); }} slotProps={{ htmlInput: { maxLength: 500 } }} />
      <Button type="submit" variant="contained" sx={{ minHeight: 48 }} disabled={busy || !complete}>Save draft</Button>
    </Stack>
  );
}
