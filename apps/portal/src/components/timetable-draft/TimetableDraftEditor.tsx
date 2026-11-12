/**
 * Timetable draft editor (feature 89: FR-008, FR-009, FR-011, FR-012, US-89.4, US-89.5).
 *
 * Week grid with school-local time labels and the school timezone, a list
 * alternative, a validation panel with jump-to-slot links, and a Publish action that
 * stays disabled with a visible reason until validation passes. Editing addresses
 * the draft version only; the published timetable is never read or written here.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import SaveIcon from '@mui/icons-material/Save';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import {
  describeTimetableDraftError,
  useTimetableDraftOptions,
  type TimetableDraftOptions,
  type TimetableDraftPeriod,
} from '@/hooks/useTimetableDraft';
import { DraftStateHeader } from './DraftStateHeader';
import { DraftConflictAlert, DraftFailureAlert, DraftPublishedAlert } from './DraftStatusAlerts';
import { DraftSlotForm } from './DraftSlotForm';
import { DraftSlotList, DraftWeekGrid, EmptyDraftSlots } from './DraftSlotViews';
import { PublishButton } from './PublishButton';
import { publishReadiness } from './publish-readiness';
import { useDraftEditor } from './useDraftEditor';
import { flaggedSlotNos } from './validation-labels';
import { ValidationPanel, type ValidationPanelStatus } from './ValidationPanel';

const EMPTY_OPTIONS: TimetableDraftOptions = {
  classes: [],
  subjects: [],
  teachers: [],
  rooms: [],
  roomsAvailable: false,
};

export interface TimetableDraftEditorProps {
  draftId: string;
  /** Academic periods; the draft's own period is looked up by its period_id. */
  periods?: readonly TimetableDraftPeriod[];
  onClose?: () => void;
}

export function TimetableDraftEditor({ draftId, periods, onClose }: TimetableDraftEditorProps) {
  const editor = useDraftEditor(draftId);
  const optionsQuery = useTimetableDraftOptions();
  const options = optionsQuery.data ?? EMPTY_OPTIONS;
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const { draft, slots, dirty, failure, conflict, publishIssues, published } = editor;

  if (editor.draftQuery.isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading draft" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Skeleton variant="text" width="40%" height={36} />
        <Skeleton variant="rectangular" height={180} />
      </Box>
    );
  }
  if (editor.draftQuery.error && !draft) {
    return (
      <Alert severity="error" role="alert" action={onClose ? <Button color="inherit" onClick={onClose}>Back</Button> : undefined}>
        {describeTimetableDraftError(editor.draftQuery.error, 'load')}
      </Alert>
    );
  }
  if (!draft) return null;

  const period = periods?.find((p) => p.id === draft.period_id) ?? null;

  const report = publishIssues ?? draft.errors;
  const visible = new Set<number>(dirty || !slots ? [] : slots.map((_s, i) => i + 1));
  const status: ValidationPanelStatus = report.length > 0
    ? 'failed'
    : dirty
      ? 'needs_revalidation'
      : draft.state === 'validated' && draft.valid
        ? 'passed'
        : 'not_validated';
  const note = dirty && report.length > 0
    ? 'These problems come from the last validation, before your unsaved changes. Save and validate again.'
    : publishIssues
      ? 'The server checked the draft again when you tried to publish and found these problems. Nothing was published.'
      : null;
  // Publish-time findings count too: the server's re-validation at commit is authoritative.
  const readiness = publishReadiness({
    draft: { ...draft, errors: report },
    unsavedChanges: dirty,
    conflict,
    busy: editor.busy,
    published: Boolean(published),
  });
  const editable = Boolean(slots) && !published && !conflict && !editor.busy;
  const flagged = dirty ? new Set<number>() : flaggedSlotNos(report);

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <DraftStateHeader
        name={draft.name}
        state={published ? 'published' : draft.state}
        timezone={draft.school_timezone}
        periodLabel={period?.name}
        revision={draft.revision}
        slotCount={slots?.length ?? draft.slot_count}
        versionNo={published?.version_no}
        unsavedChanges={dirty}
      />
      {published && <DraftPublishedAlert published={published} />}
      {failure && conflict && <DraftConflictAlert failure={failure} onReload={() => void editor.reload()} reloading={editor.draftQuery.isFetching} />}
      {failure && !conflict && <DraftFailureAlert failure={failure} onDismiss={editor.dismissFailure} />}
      {optionsQuery.isError && (
        <Alert severity="warning">Class, subject or teacher names could not be loaded. Slots show generic names until you reload.</Alert>
      )}

      <Box component="section" aria-label="Draft slots" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={view}
            onChange={(_e, next: 'grid' | 'list' | null) => next && setView(next)}
            aria-label="Slot layout"
          >
            <ToggleButton value="grid" sx={{ minHeight: 32 }}>Week grid</ToggleButton>
            <ToggleButton value="list" sx={{ minHeight: 32 }}>List</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        {slots === null ? (
          <Alert severity="info">
            {`This draft has ${draft.slot_count} saved slot${draft.slot_count === 1 ? '' : 's'}, but they cannot be listed in this session, so editing is locked to avoid overwriting them. You can still validate and publish the saved slots.`}
          </Alert>
        ) : slots.length === 0 ? (
          <EmptyDraftSlots />
        ) : view === 'grid' ? (
          <DraftWeekGrid slots={slots} options={options} timezone={draft.school_timezone} flagged={flagged} editable={editable} onRemove={editor.removeSlot} />
        ) : (
          <DraftSlotList slots={slots} options={options} timezone={draft.school_timezone} flagged={flagged} editable={editable} onRemove={editor.removeSlot} />
        )}
      </Box>

      {slots !== null && !published && (
        <DraftSlotForm
          key={`${draft.id}:${period?.id ?? "none"}`}
          options={options}
          timezone={draft.school_timezone}
          defaultDateFrom={period?.start_date}
          defaultDateTo={period?.end_date}
          disabled={!editable}
          onAdd={editor.addSlot}
        />
      )}

      <Divider />
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <Button
          variant="outlined"
          startIcon={<SaveIcon aria-hidden />}
          onClick={() => void editor.save()}
          disabled={!dirty || !editable}
          sx={{ minHeight: 40 }}
        >
          {editor.saving ? 'Saving…' : 'Save draft'}
        </Button>
        <Button
          variant="outlined"
          startIcon={<FactCheckIcon aria-hidden />}
          onClick={() => void editor.validate()}
          disabled={dirty || Boolean(published) || conflict || editor.busy}
          sx={{ minHeight: 40 }}
        >
          {editor.validating ? 'Validating…' : 'Validate draft'}
        </Button>
        {!published && (
          <PublishButton
            readiness={readiness}
            pending={editor.publishing}
            retryPending={editor.retryPending}
            periodLabel={period?.name}
            onPublish={() => void editor.publish()}
          />
        )}
      </Stack>

      <ValidationPanel status={status} issues={report} visibleSlotNos={visible} note={note} />
    </Paper>
  );
}

export default TimetableDraftEditor;
