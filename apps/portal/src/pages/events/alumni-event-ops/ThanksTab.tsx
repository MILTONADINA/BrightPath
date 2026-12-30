/**
 * US-48.9 / FR-014: a permitted AUTHOR composes minimum approved content for
 * a server-derived eligible recipient; a separately authorized DISPATCHER
 * sends it in a distinct action. Author and dispatcher are separate
 * capabilities (the server also refuses the same person with
 * ALUMNI.EVENT.SEPARATION_REQUIRED). Every authority and the recipient's
 * consent are re-checked at dispatch; a stale change denies it. A PENDING
 * delivery keeps its intent so "Check delivery" reconciles the original
 * delivery identity instead of sending again.
 */
import { useCallback, useState } from 'react';

import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import {
  composeAlumniEventThanks,
  dispatchAlumniEventThanks,
  type AlumniEventOpsThanksComposed,
  type AlumniEventOpsThanksDispatch,
} from '@/lib/api/alumni-event-ops';
import { OpsOutcome } from './OpsOutcome';
import { ConsentIndicator, ListNotAvailable, NoActionsHeld, OpsButton } from './ops-shared';
import { useAlumniEventOpsContext, useOpAllowed } from './ops-shared.helpers';
import { useOpsAction } from './useOpsAction';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHANNEL = /^[A-Z_]{2,32}$/;

interface ComposeInput {
  recipientParticipantId: string;
  contentRef: string;
  channel?: string;
}

const DELIVERY_TEXT: Record<AlumniEventOpsThanksDispatch['delivery_state'], string> = {
  SENT: 'Sent.',
  PENDING: 'Delivery is pending. Use "Check delivery" to reconcile the same delivery; do not send again.',
  FAILED: 'Delivery failed. Nothing is counted as sent.',
};

const isPendingDelivery = (r: AlumniEventOpsThanksDispatch) => r.delivery_state === 'PENDING';

export function ThanksTab() {
  const ctx = useAlumniEventOpsContext();
  const canAuthor = useOpAllowed('alumni.event.thanks.author', 'thanksCompose');
  const canDispatch = useOpAllowed('alumni.event.thanks.dispatch', 'thanksDispatch');
  const [recipient, setRecipient] = useState('');
  const [contentRef, setContentRef] = useState('');
  const [channel, setChannel] = useState('');
  const [thanksId, setThanksId] = useState('');

  const compose = useOpsAction<ComposeInput, AlumniEventOpsThanksComposed>(
    useCallback(
      (input, intentId) => composeAlumniEventThanks(ctx.eventId, input, { organizationId: ctx.organizationId, intentId }),
      [ctx.eventId, ctx.organizationId],
    ),
    useCallback(() => ctx.markDisabled('thanksCompose'), [ctx]),
  );
  const dispatch = useOpsAction<string, AlumniEventOpsThanksDispatch>(
    useCallback(
      (id, intentId) => dispatchAlumniEventThanks(ctx.eventId, id, { organizationId: ctx.organizationId, intentId }),
      [ctx.eventId, ctx.organizationId],
    ),
    useCallback(() => ctx.markDisabled('thanksDispatch'), [ctx]),
    isPendingDelivery,
  );

  const composeValid =
    UUID.test(recipient.trim()) &&
    contentRef.trim().length > 0 &&
    contentRef.trim().length <= 128 &&
    (channel.trim() === '' || CHANNEL.test(channel.trim()));
  const targetThanksId = thanksId.trim();
  const pendingDelivery = dispatch.state.phase === 'done' && isPendingDelivery(dispatch.state.result);
  const dispatchSettled = dispatch.state.phase === 'done' && !pendingDelivery;

  return (
    <Box component="section" aria-labelledby="ev48-thanks-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="ev48-thanks-heading" variant="h6" component="h3">
        Thank-you messages
      </Typography>
      <ConsentIndicator purpose="thanks" />
      <ListNotAvailable what="thank-you messages" />
      {!canAuthor && !canDispatch && compose.state.phase === 'idle' && dispatch.state.phase === 'idle' && (
        <NoActionsHeld area="thank-you" />
      )}

      {canAuthor && (
        <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography component="legend" variant="subtitle1">
            Compose (author)
          </Typography>
          <TextField
            label="Recipient participant (registration ID)"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            required
            helperText="The server confirms the recipient is eligible and has current consent"
          />
          <TextField
            label="Approved message template"
            value={contentRef}
            onChange={(e) => setContentRef(e.target.value)}
            required
            slotProps={{ htmlInput: { maxLength: 128 } }}
          />
          <TextField
            label="Channel (optional)"
            value={channel}
            onChange={(e) => setChannel(e.target.value.toUpperCase())}
            error={channel.trim() !== '' && !CHANNEL.test(channel.trim())}
            helperText="Leave blank to use the purpose’s approved channel"
          />
          <Box>
            <OpsButton
              onClick={() =>
                void compose.submit({
                  recipientParticipantId: recipient.trim(),
                  contentRef: contentRef.trim(),
                  ...(channel.trim() ? { channel: channel.trim() } : {}),
                })
              }
              disabled={!composeValid || compose.isPending || compose.isIndeterminate}
            >
              Compose thank-you
            </OpsButton>
          </Box>
        </Box>
      )}
      <OpsOutcome
        state={compose.state}
        label="Compose thank-you"
        onReconcile={() => void compose.reconcile()}
        renderSuccess={(r) => (
          <span>
            Thank-you {r.id} composed with template {r.content_ref} on channel {r.channel}. It has not been sent; a
            separate dispatcher must send it.
          </span>
        )}
      />

      {canDispatch && (
        <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography component="legend" variant="subtitle1">
            Dispatch (dispatcher)
          </Typography>
          <TextField
            label="Thank-you ID"
            value={thanksId}
            onChange={(e) => setThanksId(e.target.value)}
            required
            disabled={pendingDelivery}
            helperText="The composed thank-you to send"
          />
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <OpsButton
              variant="contained"
              onClick={() => void dispatch.submit(targetThanksId)}
              disabled={!UUID.test(targetThanksId) || dispatch.isPending || dispatch.isIndeterminate || pendingDelivery || dispatchSettled}
            >
              Dispatch thank-you
            </OpsButton>
            {pendingDelivery && (
              <OpsButton onClick={() => void dispatch.reconcile()}>Check delivery</OpsButton>
            )}
          </Box>
        </Box>
      )}
      <OpsOutcome
        state={dispatch.state}
        label="Dispatch thank-you"
        onReconcile={() => void dispatch.reconcile()}
        successTone={(r) => (r.delivery_state === 'SENT' ? 'success' : 'warning')}
        renderSuccess={(r) => (
          <span>
            {DELIVERY_TEXT[r.delivery_state]} Delivery identity {r.delivery_identity}.
          </span>
        )}
      />
    </Box>
  );
}
