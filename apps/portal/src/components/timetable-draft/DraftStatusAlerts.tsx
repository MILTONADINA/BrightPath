/**
 * Conflict (reload), failure and published-outcome alerts for the draft editor.
 * Copy maps from the registered error code and never shows internal ids.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import {
  describeTimetableDraftError,
  type TimetablePublishedView,
} from '@/hooks/useTimetableDraft';
import {
  TIMETABLE_RELEASE_UNAVAILABLE_TITLE,
  isTimetableReleaseUnavailableCode,
} from '@/hooks/useTimetableDraft/errors';
import type { DraftEditorFailure } from './useDraftEditor';

/**
 * Neutral state for an operation the active release does not admit
 * (RELEASE.OPERATION.DISABLED / RELEASE.AUTHORITY.UNAVAILABLE / legacy
 * RELEASE_AUTHORITY_UNAVAILABLE). Discriminated by code, never by HTTP status.
 */
export function DraftReleaseUnavailableAlert({ failure }: { failure: DraftEditorFailure }) {
  return (
    <Alert severity="info" role="status" data-testid="timetable-release-unavailable">
      <AlertTitle>{TIMETABLE_RELEASE_UNAVAILABLE_TITLE}</AlertTitle>
      {describeTimetableDraftError(failure.error, failure.operation)}
    </Alert>
  );
}

export function DraftConflictAlert({ failure, onReload, reloading }: {
  failure: DraftEditorFailure;
  onReload: () => void;
  reloading: boolean;
}) {
  return (
    <Alert
      severity="warning"
      role="alert"
      action={
        <Button color="inherit" size="small" onClick={onReload} disabled={reloading} sx={{ minHeight: 32 }}>
          {reloading ? 'Reloading…' : 'Reload draft'}
        </Button>
      }
    >
      <AlertTitle>The draft changed</AlertTitle>
      {describeTimetableDraftError(failure.error, failure.operation)}
      {' Reloading discards changes you have not saved in this browser. The published timetable is unchanged.'}
    </Alert>
  );
}

export function DraftFailureAlert({ failure, onDismiss }: { failure: DraftEditorFailure; onDismiss: () => void }) {
  if (isTimetableReleaseUnavailableCode(failure.error.code)) {
    return <DraftReleaseUnavailableAlert failure={failure} />;
  }
  return (
    <Alert severity="error" role="alert" onClose={onDismiss}>
      {describeTimetableDraftError(failure.error, failure.operation)}
    </Alert>
  );
}

export function DraftPublishedAlert({ published }: { published: TimetablePublishedView }) {
  const at = typeof published.provenance?.published_at === 'string' ? published.provenance.published_at : null;
  return (
    <Alert severity="success" role="status">
      <AlertTitle>{`Published as version ${published.version_no}`}</AlertTitle>
      {`This is now the current timetable (times in ${published.school_timezone}). The previous version, if any, was kept as superseded.`}
      {at ? ` Published at ${new Date(at).toLocaleString()}.` : ''}
    </Alert>
  );
}
