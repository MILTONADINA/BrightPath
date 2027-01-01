/** Every member and conversation is picked from a list; no id is typed. */
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  AUDIENCE_PURPOSES,
  fetchAudienceCandidates,
  fetchAudienceConversations,
  type AudienceDraftValues,
  type AudiencePurpose,
  type AudienceVersion,
} from '@/lib/api/communication/school-audiences';
import { isReleaseDisabled } from '@/lib/api/communication/school-lifecycle';
import { KeysetPager } from './KeysetPager';
import { useCursorPages } from './useCursorPages';

interface Props {
  organizationId: string;
  busy: boolean;
  /** The published version in force this draft replaces, if any. */
  replaces: AudienceVersion | null;
  onCancelReplace: () => void;
  onChange: () => void;
  onSave: (values: AudienceDraftValues) => void;
}

export function AudienceDraftForm({
  organizationId,
  busy,
  replaces,
  onCancelReplace,
  onChange,
  onSave,
}: Props) {
  const [purpose, setPurpose] = useState<AudiencePurpose>(
    (replaces?.purpose as AudiencePurpose) ?? 'guardian_messaging'
  );
  const [conversationId, setConversationId] = useState('');
  const [locale, setLocale] = useState(replaces?.locale ?? 'en');
  const [reason, setReason] = useState('');
  const [members, setMembers] = useState<string[]>([]);
  const pages = useCursorPages();
  const conversationPages = useCursorPages();
  const conversations = useQuery({
    queryKey: ['audience-conversations', organizationId, conversationPages.after ?? 'first'],
    queryFn: () => fetchAudienceConversations(organizationId, conversationPages.after),
    retry: false,
  });
  const candidates = useQuery({
    queryKey: ['audience-candidates', organizationId, purpose, pages.after ?? 'first'],
    queryFn: () => fetchAudienceCandidates(organizationId, purpose, pages.after),
    retry: false,
  });
  const complete = Boolean(conversationId && locale.trim() && reason.trim() && members.length);
  const failed = conversations.isError || candidates.isError;

  function toggle(id: string) {
    onChange();
    setMembers((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
    );
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete) return;
    onSave({
      conversation_id: conversationId,
      purpose,
      locale: locale.trim(),
      member_relationship_ids: members,
      reason: reason.trim(),
      ...(replaces ? { supersedes_audience_id: replaces.id } : {}),
    });
  }

  return (
    <Stack component="form" spacing={2} onSubmit={submit} aria-label="Draft an audience">
      {failed && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button
              sx={{ minHeight: 48 }}
              onClick={() => {
                void conversations.refetch();
                void candidates.refetch();
              }}
            >
              Retry
            </Button>
          }
        >
          {isReleaseDisabled(candidates.error)
            ? 'This is not available in your school’s release.'
            : 'Could not load. Try again.'}
        </Alert>
      )}
      {replaces && (
        <Alert
          severity="info"
          action={
            <Button sx={{ minHeight: 48 }} onClick={onCancelReplace}>
              Cancel replacement
            </Button>
          }
        >
          This draft replaces version {replaces.version} once a named approver publishes it.
        </Alert>
      )}
      <TextField
        select
        label="Purpose"
        value={purpose}
        disabled={Boolean(replaces)}
        onChange={(event) => {
          onChange();
          setPurpose(event.target.value as AudiencePurpose);
          setMembers([]);
          pages.reset();
        }}
      >
        {AUDIENCE_PURPOSES.map((item) => (
          <MenuItem key={item.value} value={item.value}>
            {item.label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        required
        label="Conversation"
        value={conversationId}
        onChange={(event) => {
          onChange();
          setConversationId(event.target.value);
        }}
        helperText={
          conversations.data && !conversations.data.items.length
            ? 'You are in no conversation yet. Start one in Messages.'
            : undefined
        }
      >
        {(conversations.data?.items ?? []).map((item) => (
          <MenuItem key={item.id} value={item.id}>
            {`${item.title || 'Untitled conversation'} (${item.member_count} members)`}
          </MenuItem>
        ))}
      </TextField>
      <KeysetPager
        previousLabel="Previous conversations"
        nextLabel="Next conversations"
        atStart={conversationPages.atStart}
        nextCursor={conversations.data?.next_cursor}
        onPrevious={() => {
          setConversationId('');
          conversationPages.previous();
        }}
        onNext={(cursor) => {
          setConversationId('');
          conversationPages.next(cursor);
        }}
      />
      <TextField
        required
        label="Language code"
        value={locale}
        onChange={(event) => {
          onChange();
          setLocale(event.target.value);
        }}
      />
      <Typography>Members ({members.length} selected)</Typography>
      {candidates.isPending && <Typography role="status">Loading…</Typography>}
      {pages.atStart && candidates.data?.items.length === 0 && (
        <Typography>No current recipient link for this purpose.</Typography>
      )}
      <FormGroup>
        {(candidates.data?.items ?? []).map((item) => (
          <FormControlLabel
            key={item.relationship_id}
            sx={{ minHeight: 48 }}
            control={
              <Checkbox
                checked={members.includes(item.relationship_id)}
                onChange={() => toggle(item.relationship_id)}
              />
            }
            label={`${item.guardian_name}, for ${item.learner_name}`}
          />
        ))}
      </FormGroup>
      <KeysetPager
        previousLabel="Previous members"
        nextLabel="Next members"
        atStart={pages.atStart}
        nextCursor={candidates.data?.next_cursor}
        onPrevious={pages.previous}
        onNext={pages.next}
      />
      <TextField
        required
        multiline
        label="Reason"
        value={reason}
        onChange={(event) => {
          onChange();
          setReason(event.target.value);
        }}
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
      <Button type="submit" variant="contained" sx={{ minHeight: 48 }} disabled={busy || !complete}>
        Save draft
      </Button>
    </Stack>
  );
}
