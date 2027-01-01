/**
 * features/feature-09 FR-023 (/communication/send): pick a published audience and
 * one of its drafter's unsent messages, read who will not receive it and why,
 * then send. Everything shown belongs to the current school only.
 */
import { useState } from 'react';
import { Alert, Box, CircularProgress, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchDeskAudiences, fetchDeskMessages, fetchDeskPreview } from '@/lib/api/comm-dispatch-desk';
import DispatchComposer from './DispatchComposer';
import { PagedSelect } from './PagedSelect';
import { useDeskList } from './useDeskList';
import { SentDispatches } from './SentDispatches';

const REASONS: Record<string, string> = {
  link_not_current: 'the link to the learner is no longer current',
  no_account: 'no account',
  no_sms_consent: 'no consent to text messages',
  not_in_conversation: 'not in the conversation',
  blocked: 'blocked',
  opted_out: 'opted out',
  same_person: 'is the drafter',
};

const short = (text: string | null) => (text ?? '').replace(/_/g, ' ');

function SendForSchool({ school }: { school: string }) {
  const [audience, setAudience] = useState('');
  const [message, setMessage] = useState('');
  const client = useQueryClient();
  const audiences = useDeskList(['audiences', school], (c) => fetchDeskAudiences(school, c));
  const messages = useDeskList(['messages', school, audience], (c) =>
    audience
      ? fetchDeskMessages(school, audience, c)
      : Promise.resolve({ items: [], total: 0, next_cursor: null }),
  );
  const preview = useQuery({
    queryKey: ['comm-dispatch-desk', 'preview', school, audience, message],
    queryFn: () => fetchDeskPreview(school, audience, message),
    enabled: !!audience && !!message,
    retry: false,
  });

  return (
    <>
      <PagedSelect
        label="Audience"
        empty="No published audience that another person drafted."
        list={audiences}
        value={audience}
        idOf={(item) => item.id}
        textOf={(item) =>
          `${item.conversation_title ?? 'Conversation'}: ${short(item.purpose)}, ${item.locale}, ${item.member_count} members`
        }
        onChange={(id) => {
          setAudience(id);
          setMessage('');
        }}
      />
      {audience ? (
        <PagedSelect
          key={audience}
          label="Message to send"
          empty="No unsent message for this audience."
          list={messages}
          value={message}
          idOf={(item) => item.id}
          textOf={(item) => item.excerpt}
          onChange={setMessage}
        />
      ) : null}
      {preview.isFetching ? <CircularProgress aria-label="Checking recipients" /> : null}
      {preview.isError ? (
        <Alert severity="error">This message cannot be sent to this audience.</Alert>
      ) : null}
      {preview.data && !preview.isFetching ? (
        <>
          <Alert severity={preview.data.will_not_receive ? 'warning' : 'info'}>
            {preview.data.will_receive} of {preview.data.members} will receive it.{' '}
            {preview.data.will_not_receive} will not.
            <ul>
              {Object.entries(preview.data.reasons)
                .filter(([, count]) => count > 0)
                .map(([reason, count]) => (
                  <li key={reason}>{`${count}: ${REASONS[reason] ?? short(reason)}`}</li>
                ))}
            </ul>
          </Alert>
          <DispatchComposer
            key={`${message}:${audience}:${preview.data.reviewed_digest}`}
            schoolId={school}
            reviewedDigest={preview.data.reviewed_digest}
            messageRef={message}
            audienceRef={audience}
            messagePreview={preview.data.body}
            onAccepted={() => void client.invalidateQueries({ queryKey: ['comm-dispatch-desk', 'sent', school] })}
            onContentChanged={() => void preview.refetch()}
          />
        </>
      ) : null}
      <SentDispatches school={school} />
    </>
  );
}

export default function DispatchSendPage() {
  const school = useAuth().getCurrentOrganizationId?.() ?? null;
  return (
    <Box sx={{ maxWidth: 'md', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">Send a message</Typography>
      {school ? <SendForSchool key={school} school={school} /> : <Alert severity="info">Choose a school first.</Alert>}
    </Box>
  );
}
