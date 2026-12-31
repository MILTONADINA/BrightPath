/**
 * Route: /platform-admin/webhook-event-types (feature 76 FR-014). One operator
 * drafts an event type, a different one approves it, the drafter publishes it.
 * The route gate is presentation only; the backend decides authority.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DashboardLayout } from '@/components/DashboardLayout';
import {
  draftEventType,
  requestWithdrawal,
  confirmWithdrawal,
  eventTypeError,
  fetchEventTypes,
  fetchEventTypeSources,
  type EventType,
  type EventTypeSource,
} from '@/lib/api/platform/webhook-event-types';
import { EventTypeDraftForm } from './EventTypeDraftForm';
import { PagedList } from './PagedList';
import { SourceRow } from './SourceRow';

export default function WebhookEventTypesPage() {
  const client = useQueryClient();
  const [reviewRef, setReviewRef] = useState('');
  const [reason, setReason] = useState('');
  const [withdrawal, setWithdrawal] = useState('');
  const act = useMutation({
    mutationFn: (send: () => Promise<unknown>) => send(),
    retry: false,
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['webhook-event-type-sources'] }),
        client.invalidateQueries({ queryKey: ['webhook-event-types'] }),
      ]),
  });
  return (
    <DashboardLayout>
      <Box sx={{ display: 'grid', gap: 2, p: { xs: 2, md: 3 }, maxWidth: 960 }}>
        <Typography component="h1" variant="h5">Webhook event types</Typography>
        <Typography color="text.secondary">
          One operator drafts an event type, a different operator approves it, and the drafter publishes it.
        </Typography>
        {act.isError && <Alert severity="error">{eventTypeError(act.error)}</Alert>}
        {act.isSuccess && <Alert severity="success">Saved.</Alert>}

        <Typography component="h2" variant="h6">Published</Typography>
        <Typography>Withdrawal stops new events after another operator confirms. Existing deliveries stay unchanged.</Typography>
        <TextField label="Withdrawal reason" value={withdrawal} onChange={e => setWithdrawal(e.target.value)} />
        <PagedList<EventType>
          queryKey="webhook-event-types"
          label="Published event types"
          empty="No event type is published yet."
          fetchPage={fetchEventTypes}
          row={(type) => (
            <Box component="li" key={type.event_type} sx={{ py: 1 }}>
              {type.event_type} (schema {type.schema_version}), data classes: {type.data_classes.join(', ')}
              <Typography>Version {type.version}: {type.state} {type.withdrawal_reason}</Typography>
              {type.state === 'published' && <Button disabled={!withdrawal.trim() || act.isPending}
                onClick={() => act.mutate(() => requestWithdrawal(type.event_type, withdrawal.trim()), { onSuccess: () => setWithdrawal('') })}>
                Request withdrawal
              </Button>}
              {type.state === 'requested' && (type.requested_by_me ? 'Waiting for a different operator' :
                <Button disabled={act.isPending} onClick={() => act.mutate(() => confirmWithdrawal(type.event_type))}>Confirm withdrawal</Button>)}
            </Box>
          )}
        />

        <Typography component="h2" variant="h6">Drafts</Typography>
        <TextField label="Review reference" value={reviewRef} onChange={(e) => setReviewRef(e.target.value)} />
        <TextField label="Review reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        <PagedList<EventTypeSource>
          queryKey="webhook-event-type-sources"
          label="Event type drafts"
          empty="No drafts yet."
          fetchPage={fetchEventTypeSources}
          row={(source) => (
            <SourceRow
              key={`${source.event_type}~${source.source_version}`}
              source={source}
              reviewRef={reviewRef.trim()}
              reason={reason.trim()}
              busy={act.isPending}
              send={act.mutate}
            />
          )}
        />

        <Typography component="h2" variant="h6">New draft</Typography>
        <EventTypeDraftForm busy={act.isPending} onSubmit={(draft) => act.mutate(() => draftEventType(draft))} />
      </Box>
    </DashboardLayout>
  );
}
