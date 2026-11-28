/**
 * US-48.5 / FR-008: publish ONE exact event version to the server-derived
 * audience, then dispatch its queued invitations in a separate action. The
 * operator never picks an audience or recipient list (the backend refuses
 * such keys); dispatch reports counts only, never recipient identities.
 */
import { useCallback, useState } from 'react';

import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import {
  dispatchAlumniEventInvitations,
  publishAlumniEventVersion,
  type AlumniEventOpsInvitationDispatch,
  type AlumniEventOpsPublication,
} from '@/lib/api/alumni-event-ops';
import { OpsOutcome } from './OpsOutcome';
import { NoActionsHeld, OpsButton } from './ops-shared';
import { useAlumniEventOpsContext, useOpAllowed } from './ops-shared.helpers';
import { useOpsAction } from './useOpsAction';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function PublicationPanel() {
  const ctx = useAlumniEventOpsContext();
  const canPublish = useOpAllowed('alumni.event.publish', 'publish');
  const canDispatch = useOpAllowed('alumni.event.publish', 'dispatchInvitations');
  const [publicationId, setPublicationId] = useState('');

  const publish = useOpsAction<number, AlumniEventOpsPublication>(
    useCallback(
      (version, intentId) =>
        publishAlumniEventVersion(ctx.eventId, version, { organizationId: ctx.organizationId, intentId }),
      [ctx.eventId, ctx.organizationId],
    ),
    useCallback(() => ctx.markDisabled('publish'), [ctx]),
  );
  const dispatch = useOpsAction<string, AlumniEventOpsInvitationDispatch>(
    useCallback(
      (pubId, intentId) =>
        dispatchAlumniEventInvitations(ctx.eventId, pubId, { organizationId: ctx.organizationId, intentId }),
      [ctx.eventId, ctx.organizationId],
    ),
    useCallback(() => ctx.markDisabled('dispatchInvitations'), [ctx]),
  );

  const effectivePublicationId =
    publish.state.phase === 'done' ? publish.state.result.publication_id : publicationId.trim();

  if (!canPublish && !canDispatch && publish.state.phase === 'idle' && dispatch.state.phase === 'idle') {
    return <NoActionsHeld area="publication" />;
  }

  return (
    <Box component="section" aria-labelledby="ev48-publication-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="ev48-publication-heading" variant="h6" component="h3">
        Publish version and invitations
      </Typography>
      <Typography variant="body2" color="text.secondary">
        The audience, window, capacity and fee policy come from the approved event version on the server. Recipients
        who withdrew communication consent are skipped when invitations are dispatched.
      </Typography>

      {canPublish && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Typography>Event version {ctx.eventVersion}</Typography>
          <OpsButton
            onClick={() => void publish.submit(ctx.eventVersion)}
            disabled={publish.isPending || publish.isIndeterminate}
          >
            Publish version {ctx.eventVersion}
          </OpsButton>
        </Box>
      )}
      <OpsOutcome
        state={publish.state}
        label="Publish"
        onReconcile={() => void publish.reconcile()}
        renderSuccess={(r) => (
          <span>
            Version {r.event_version} is {r.state.toLowerCase()}; {r.audience_size} invitations queued; capacity{' '}
            {r.capacity}. Publication {r.publication_id}.
          </span>
        )}
      />

      {canDispatch && (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
          {publish.state.phase !== 'done' && (
            <TextField
              label="Publication ID"
              value={publicationId}
              onChange={(e) => setPublicationId(e.target.value)}
              helperText="From a publish result"
              size="medium"
            />
          )}
          <OpsButton
            onClick={() => void dispatch.submit(effectivePublicationId)}
            disabled={!UUID.test(effectivePublicationId) || dispatch.isPending || dispatch.isIndeterminate}
          >
            Dispatch invitations
          </OpsButton>
        </Box>
      )}
      <OpsOutcome
        state={dispatch.state}
        label="Dispatch invitations"
        onReconcile={() => void dispatch.reconcile()}
        renderSuccess={(r) => (
          <span>
            Sent {r.dispatched}; still queued {r.queued}; skipped because consent or audience is no longer current {r.denied};
            delivery failed {r.failed}. Failed deliveries are never counted as sent.
          </span>
        )}
      />
    </Box>
  );
}
