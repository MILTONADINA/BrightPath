/**
 * Feature 46 staff event editor (US-46.1, US-46.2, US-46.3). Creates a draft,
 * appends versions with CAS and publishes one exact version. Every field maps
 * to the backend DTO; the server derives the time zone, the UTC instants and
 * the audience, and names every missing contract when it refuses to publish.
 */
import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  useAlumniEventDetail,
  useAlumniEventSchool,
  useOnlineStatus,
} from '@/hooks/useAlumniEventSetup';
import type { AlumniEventPolicyView, AlumniEventView } from '@/lib/api/alumni-event-setup';
import { EventIntervalFields, type IntervalValue } from './EventIntervalFields';
import { EventLocationPicker } from './EventLocationPicker';
import { EventAudiencePreview, EventProviderSessionField } from './EventAudienceAndSession';
import { EventPolicySection } from './EventPolicySection';
import { EventFeeObligationField } from './EventFeeObligationField';
import { isFeeReferenceValid } from './EventFeeObligationField.helpers';
import { EventEditorStatus } from './EventEditorStatus';
import { readProblemForQuery } from './alumniEventProblem';
import { STATE_COPY } from './alumniEventEditorCopy';
import {
  EMPTY_EDITOR_FORM,
  clearedFields,
  comparable,
  formFromVersion,
  sameForm,
  type AlumniEventEditorForm,
} from './alumniEventEditorForm';
import { useAlumniEventEditorActions } from './useAlumniEventEditorActions';

export interface AlumniEventEditorProps {
  /** An existing event to edit; omit to create a new draft. */
  eventId?: string | null;
  onClose?: () => void;
  onSaved?: (view: AlumniEventView) => void;
}

function loadProblemText(error: unknown): string {
  const problem = readProblemForQuery(error);
  if (problem.kind === 'denied') return STATE_COPY.denied;
  if (problem.kind === 'disabled') return STATE_COPY.disabled;
  if (problem.kind === 'not_found') return STATE_COPY.notFound;
  if (problem.kind === 'offline') return STATE_COPY.offline;
  return STATE_COPY.loadError;
}

export function AlumniEventEditor({ eventId: initialEventId = null, onClose, onSaved }: AlumniEventEditorProps) {
  const [eventId, setEventId] = useState<string | null>(initialEventId);
  const [form, setForm] = useState<AlumniEventEditorForm>(EMPTY_EDITOR_FORM);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [policies, setPolicies] = useState<AlumniEventPolicyView[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const online = useOnlineStatus();
  const school = useAlumniEventSchool();
  const detail = useAlumniEventDetail(eventId);
  const view = detail.data ?? null;
  const saved = useMemo(() => formFromVersion(view?.version), [view]);
  const timezone = view?.version?.timezone ?? school.timezone;
  const organizationId = view?.organization_id ?? school.organizationId;

  useEffect(() => {
    if (eventId && view && loadedFor !== eventId) {
      setForm(formFromVersion(view.version));
      setLoadedFor(eventId);
    }
  }, [eventId, view, loadedFor]);

  const actions = useAlumniEventEditorActions({
    eventId,
    currentVersion: view?.current_version ?? null,
    organizationId,
    form,
    onConflict: () => void detail.refetch(),
    onSettled: (next, kind) => {
      setEventId(next.event_id);
      setLoadedFor(next.event_id);
      setForm(formFromVersion(next.version));
      setNotice(
        kind === 'publish'
          ? `Version ${next.published_version ?? next.version?.version ?? ''} is published.`
          : `Draft version ${next.current_version ?? next.version?.version ?? ''} saved.`,
      );
      onSaved?.(next);
    },
  });

  const update = (patch: Partial<AlumniEventEditorForm>) => {
    setNotice(null);
    if (actions.problem && !actions.unresolved) actions.clearProblem();
    setForm((prev) => ({ ...prev, ...patch }));
  };

  if (eventId && detail.isLoading) {
    return (
      <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 3 }}>
        <CircularProgress size={24} aria-hidden />
        <Typography>Loading event…</Typography>
      </Box>
    );
  }
  if (eventId && detail.isError && !view) {
    return (
      <Alert
        severity="error"
        role="alert"
        action={<Button color="inherit" onClick={() => void detail.refetch()} sx={{ minHeight: 48 }}>Try again</Button>}
      >
        {loadProblemText(detail.error)}
      </Alert>
    );
  }

  const dirty = eventId ? !sameForm(form, saved) : true;
  const cleared = eventId ? clearedFields(form, saved) : [];
  const blocked = !online || actions.pending || actions.unresolved;
  const canSave =
    !blocked &&
    dirty &&
    Boolean(organizationId) &&
    form.title.trim() !== '' &&
    form.event_type.trim() !== '' &&
    form.startDate !== '' &&
    isFeeReferenceValid(form.fee_obligation_ref) &&
    cleared.length === 0;
  const currentVersion = view?.current_version ?? null;
  const alreadyPublished = currentVersion !== null && view?.published_version === currentVersion;
  const canPublish = !blocked && Boolean(eventId) && !dirty && currentVersion !== null && !alreadyPublished;
  const problem =
    actions.problem?.kind === 'offline' && online ? { ...actions.problem, kind: 'indeterminate' as const } : actions.problem;
  const setIntervalField = (field: keyof IntervalValue, next: string) =>
    update({ [field]: next } as Partial<AlumniEventEditorForm>);

  return (
    <Box component="form" aria-label="Alumni event" noValidate onSubmit={(e) => e.preventDefault()} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {!online && <Alert severity="warning" role="alert">{STATE_COPY.offline}</Alert>}
      {!organizationId && <Alert severity="info">{STATE_COPY.noSchool}</Alert>}
      {view && (
        <Typography variant="body2" color="text.secondary" data-testid="editor-version-line">
          {`Editing version ${currentVersion ?? '?'}`}
          {view.published_version ? `; version ${view.published_version} is published` : '; not published yet'}
        </Typography>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField label="Event title" required value={form.title} onChange={(e) => update({ title: e.target.value })} slotProps={{ htmlInput: { maxLength: 255 } }} />
        <TextField
          label="Event type"
          required
          value={form.event_type}
          onChange={(e) => update({ event_type: e.target.value })}
          helperText="For example reunion or career talk. The type is a label only; it sets no rules."
          slotProps={{ htmlInput: { maxLength: 80 } }}
        />
        <TextField label="Description" multiline minRows={3} value={form.description} onChange={(e) => update({ description: e.target.value })} slotProps={{ htmlInput: { maxLength: 5000 } }} />
      </Box>
      <Divider />
      <EventIntervalFields
        value={form}
        timezone={timezone}
        serverIntervalCode={problem?.kind === 'refused' ? problem.intervalCode : null}
        onChange={setIntervalField}
      />
      <Divider />
      <EventLocationPicker organizationId={organizationId} locationRefId={form.location_ref_id} disabled={!online} onValidated={(ref) => update({ location_ref_id: ref })} />
      <Divider />
      <EventAudiencePreview audienceRuleVersion={view?.version?.audience_rule_version ?? null} />
      <EventProviderSessionField />
      <Divider />
      <EventPolicySection
        organizationId={organizationId}
        timezone={timezone}
        policies={policies}
        selectedId={form.policy_version_id}
        disabled={!online}
        onSelect={(id) => update({ policy_version_id: id })}
        onPolicySaved={(policy) => {
          setPolicies((prev) => [...prev.filter((p) => p.policy_version_id !== policy.policy_version_id), policy]);
          update({ policy_version_id: policy.policy_version_id });
        }}
      />
      <EventFeeObligationField value={form.fee_obligation_ref} onChange={(next) => update({ fee_obligation_ref: next })} />
      {cleared.length > 0 && (
        <Alert severity="info">
          {`Removing a saved ${cleared.join(', ')} is not supported yet. Put the saved value back to continue.`}
        </Alert>
      )}
      {problem && (
        <EventEditorStatus
          problem={problem}
          yours={comparable(form)}
          server={detail.isFetching || !view ? null : comparable(saved)}
          pending={actions.pending}
          onCheckStatus={actions.checkStatus}
          onUseServerVersion={() => {
            setForm(saved);
            actions.clearProblem();
          }}
        />
      )}
      {notice && <Alert severity="success" role="status">{notice}</Alert>}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {onClose && <Button onClick={onClose} sx={{ minHeight: 48 }}>Close</Button>}
        <Button variant="outlined" onClick={actions.save} disabled={!canSave} sx={{ minHeight: 48 }}>
          {actions.pending ? 'Saving…' : eventId ? 'Save as new version' : 'Save draft'}
        </Button>
        <Button
          variant="contained"
          onClick={actions.publish}
          disabled={!canPublish}
          aria-describedby="alumni-event-publish-help"
          sx={{ minHeight: 48 }}
        >
          {currentVersion ? `Publish version ${currentVersion}` : 'Publish'}
        </Button>
      </Box>
      <Typography id="alumni-event-publish-help" variant="body2" color="text.secondary">
        {alreadyPublished
          ? `Version ${currentVersion} is the published version.`
          : eventId && dirty
            ? 'Save your changes as a new version before publishing.'
            : 'Publishing needs a start and end time, a confirmed place and a registration policy.'}
      </Typography>
    </Box>
  );
}
