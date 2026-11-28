/**
 * US-48.7 / FR-012: draft one exact media version (approved fields, audience
 * code, identifiable subjects), then publish it as a separate action. The
 * server re-reads each subject's current media consent at publish; a
 * withdrawn grant answers ALUMNI.CONSENT.MISSING and nothing is disclosed.
 * Attendance and participant consent never create publisher capability.
 */
import { useCallback, useState } from 'react';

import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import {
  draftAlumniEventMedia,
  publishAlumniEventMedia,
  type AlumniEventOpsMediaDraftInput,
  type AlumniEventOpsMediaVersion,
} from '@/lib/api/alumni-event-ops';
import { OpsOutcome } from './OpsOutcome';
import { ConsentIndicator, ListNotAvailable, NoActionsHeld, OpsButton } from './ops-shared';
import { useAlumniEventOpsContext, useOpAllowed } from './ops-shared.helpers';
import { useOpsAction } from './useOpsAction';

const FIELD = /^[a-z][a-z0-9_]{1,63}$/;
const AUDIENCE = /^[A-Z_]{3,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const splitList = (value: string) =>
  value
    .split(/[\s,]+/)
    .map((v) => v.trim())
    .filter(Boolean);

function MediaSummary({ r }: { r: AlumniEventOpsMediaVersion }) {
  return (
    <span>
      Media {r.id} version {r.version} is {r.state.toLowerCase()} for audience {r.audience}; fields{' '}
      {r.fields.join(', ')}; {r.subject_count} identifiable subject(s)
      {r.published_at ? `; published ${new Date(r.published_at).toLocaleString()}` : ''}.
    </span>
  );
}

export function MediaTab() {
  const ctx = useAlumniEventOpsContext();
  const canDraft = useOpAllowed('alumni.event.media.publish', 'mediaDraft');
  const canPublish = useOpAllowed('alumni.event.media.publish', 'mediaPublish');
  const [objectRef, setObjectRef] = useState('');
  const [fields, setFields] = useState('');
  const [audience, setAudience] = useState('');
  const [subjects, setSubjects] = useState('');

  const draft = useOpsAction<AlumniEventOpsMediaDraftInput, AlumniEventOpsMediaVersion>(
    useCallback(
      (input, intentId) => draftAlumniEventMedia(ctx.eventId, input, { organizationId: ctx.organizationId, intentId }),
      [ctx.eventId, ctx.organizationId],
    ),
    useCallback(() => ctx.markDisabled('mediaDraft'), [ctx]),
  );
  const publish = useOpsAction<AlumniEventOpsMediaVersion, AlumniEventOpsMediaVersion>(
    useCallback(
      (version, intentId) =>
        publishAlumniEventMedia(
          ctx.eventId,
          version.id,
          // The publisher confirms the exact drafted version and audience; a
          // substituted audience is refused by the server.
          { version: version.version, audience: version.audience },
          { organizationId: ctx.organizationId, intentId },
        ),
      [ctx.eventId, ctx.organizationId],
    ),
    useCallback(() => ctx.markDisabled('mediaPublish'), [ctx]),
  );

  const fieldList = splitList(fields);
  const subjectList = splitList(subjects);
  const draftValid =
    objectRef.trim().length > 0 &&
    objectRef.trim().length <= 256 &&
    fieldList.length >= 1 &&
    fieldList.length <= 20 &&
    new Set(fieldList).size === fieldList.length &&
    fieldList.every((f) => FIELD.test(f)) &&
    AUDIENCE.test(audience.trim()) &&
    subjectList.length <= 100 &&
    new Set(subjectList).size === subjectList.length &&
    subjectList.every((s) => UUID.test(s));
  const drafted = draft.state.phase === 'done' ? draft.state.result : null;

  return (
    <Box component="section" aria-labelledby="ev48-media-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="ev48-media-heading" variant="h6" component="h3">
        Event media
      </Typography>
      <ConsentIndicator purpose="media" />
      <ListNotAvailable what="event media versions" />
      {!canDraft && !canPublish && draft.state.phase === 'idle' && <NoActionsHeld area="media" />}

      {canDraft && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: '1fr 1fr' } }}>
          <TextField label="Media object reference" value={objectRef} onChange={(e) => setObjectRef(e.target.value)} required />
          <TextField
            label="Audience code"
            value={audience}
            onChange={(e) => setAudience(e.target.value.toUpperCase())}
            required
            helperText="An approved audience code, for example SCHOOL_STAFF"
          />
          <TextField
            label="Approved fields"
            value={fields}
            onChange={(e) => setFields(e.target.value)}
            required
            helperText="Comma-separated field names (lower case)"
          />
          <TextField
            label="Identifiable participants"
            value={subjects}
            onChange={(e) => setSubjects(e.target.value)}
            helperText="Registration IDs of everyone identifiable, comma-separated (max 100)"
          />
          <Box>
            <OpsButton
              onClick={() =>
                void draft.submit({
                  objectRef: objectRef.trim(),
                  fields: fieldList,
                  audience: audience.trim(),
                  subjectParticipantIds: subjectList,
                })
              }
              disabled={!draftValid || draft.isPending || draft.isIndeterminate}
            >
              Save media draft
            </OpsButton>
          </Box>
        </Box>
      )}
      <OpsOutcome
        state={draft.state}
        label="Media draft"
        onReconcile={() => void draft.reconcile()}
        renderSuccess={(r) => <MediaSummary r={r} />}
      />

      {canPublish && drafted && drafted.state !== 'PUBLISHED' && (
        <Box>
          <OpsButton
            variant="contained"
            onClick={() => void publish.submit(drafted)}
            disabled={publish.isPending || publish.isIndeterminate || publish.state.phase === 'done'}
          >
            Publish media version {drafted.version}
          </OpsButton>
        </Box>
      )}
      <OpsOutcome
        state={publish.state}
        label="Media publish"
        onReconcile={() => void publish.reconcile()}
        renderSuccess={(r) => <MediaSummary r={r} />}
      />
    </Box>
  );
}
