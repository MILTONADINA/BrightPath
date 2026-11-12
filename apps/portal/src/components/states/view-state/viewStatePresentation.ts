/**
 * Feature 41 FR-005/FR-006 presentation table for ViewStateBoundary.
 *
 * Every state carries text and an icon (never a colour-only signal). Only
 * `committed` has the success tone and a check icon: pending, indeterminate,
 * reconciling and provider-degraded never present as success, and
 * provider-degraded never uses the error tone or "failed" wording.
 * Copy is English only (FIRST_SCHOOL_PORTAL_V1 is English only).
 */
import type { SvgIconComponent } from '@mui/icons-material';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import CloudQueueIcon from '@mui/icons-material/CloudQueue';
import CloudSyncIcon from '@mui/icons-material/CloudSync';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import EditNoteIcon from '@mui/icons-material/EditNote';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import InboxIcon from '@mui/icons-material/Inbox';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import LoginIcon from '@mui/icons-material/Login';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import ScheduleIcon from '@mui/icons-material/Schedule';
import SyncIcon from '@mui/icons-material/Sync';
import SystemUpdateAltIcon from '@mui/icons-material/SystemUpdateAlt';
import { PENDING_TEXT, type SafeAction, type ViewState } from './viewState';

/** Semantic tone; mapped to palette colours by the boundary. */
export type ViewTone = 'neutral' | 'info' | 'warning' | 'error' | 'success';

export interface ViewStatePresentation {
  title: string;
  description: string;
  icon: SvgIconComponent;
  tone: ViewTone;
  /** Whether the caller's children (the data) may be shown in this state. */
  showsContent: boolean;
}

export const VIEW_STATE_PRESENTATION: Readonly<Record<ViewState, ViewStatePresentation>> = {
  not_requested: {
    title: 'Not loaded yet',
    description: 'Choose what to show to load records.',
    icon: PlayCircleOutlineIcon,
    tone: 'neutral',
    showsContent: false,
  },
  loading: {
    title: 'Loading',
    description: 'Getting the latest records from the server.',
    icon: HourglassEmptyIcon,
    tone: 'neutral',
    showsContent: false,
  },
  current: {
    title: 'Up to date',
    description: 'Showing records confirmed by the server.',
    icon: CloudQueueIcon,
    tone: 'neutral',
    showsContent: true,
  },
  empty: {
    title: 'No records',
    description: 'The server confirmed there are no records in this view.',
    icon: InboxIcon,
    tone: 'neutral',
    showsContent: false,
  },
  stale_offline: {
    title: 'Showing last confirmed information',
    description: 'The server could not be reached. Nothing is saved on this device.',
    icon: CloudOffIcon,
    tone: 'warning',
    showsContent: true,
  },
  error: {
    title: 'Could not load this information',
    description: 'This is a loading problem, not an empty list.',
    icon: ErrorOutlineIcon,
    tone: 'error',
    showsContent: false,
  },
  local_draft: {
    title: 'Draft on this screen',
    description: 'This draft has not been sent and is not saved.',
    icon: EditNoteIcon,
    tone: 'info',
    showsContent: true,
  },
  pending_intent: {
    title: PENDING_TEXT,
    description: 'It is not saved until the server confirms it.',
    icon: ScheduleIcon,
    tone: 'info',
    showsContent: true,
  },
  committed: {
    title: 'Saved',
    description: 'The server confirmed this record.',
    icon: CheckCircleOutlineIcon,
    tone: 'success',
    showsContent: true,
  },
  conflict: {
    title: 'This record changed elsewhere',
    description: 'Compare both versions before choosing which to keep.',
    icon: CompareArrowsIcon,
    tone: 'warning',
    showsContent: false,
  },
  rejected: {
    title: 'Not accepted',
    description: 'The server did not accept this.',
    icon: BlockIcon,
    tone: 'error',
    showsContent: false,
  },
  indeterminate: {
    title: 'Outcome not confirmed yet',
    description: 'We could not confirm whether this was recorded. Do not repeat it; check its outcome first.',
    icon: HelpOutlineIcon,
    tone: 'info',
    showsContent: false,
  },
  reconciling: {
    title: 'Checking the outcome',
    description: 'We are confirming the result with the server.',
    icon: SyncIcon,
    tone: 'info',
    showsContent: false,
  },
  retained_for_manual_recovery: {
    title: 'Kept for manual follow-up',
    description: 'This item needs staff follow-up and has not been sent again.',
    icon: Inventory2OutlinedIcon,
    tone: 'info',
    showsContent: false,
  },
  sign_in_required: {
    title: 'Sign in to continue',
    description: 'Your session ended.',
    icon: LoginIcon,
    tone: 'neutral',
    showsContent: false,
  },
  locked_revoked: {
    title: 'Access has changed',
    description: 'This content is no longer available to you and has been removed from this screen.',
    icon: LockOutlinedIcon,
    tone: 'warning',
    showsContent: false,
  },
  disabled: {
    title: 'Not available in your plan or release',
    description: 'This feature is not turned on for your school.',
    icon: RemoveCircleOutlineIcon,
    tone: 'neutral',
    showsContent: false,
  },
  update_required: {
    title: 'Update required',
    description: 'Update to continue.',
    icon: SystemUpdateAltIcon,
    tone: 'warning',
    showsContent: false,
  },
  provider_degraded: {
    title: 'Waiting for a connected service',
    description: 'The result will be confirmed when the service responds. Do not repeat the request.',
    icon: CloudSyncIcon,
    tone: 'warning',
    showsContent: false,
  },
};

/**
 * Button label per safe action. `null` means the action offers no button
 * (`explain_unavailable_no_retry` is an explanation without a success path;
 * the revoked lock redirects through the caller's onRevoked callback).
 */
export const SAFE_ACTION_LABEL: Readonly<Record<SafeAction, string | null>> = {
  none: null,
  none_fail_closed: null,
  retry_read: 'Try again',
  retry: 'Refresh',
  sign_in_keep_draft: 'Sign in',
  lock_quarantine_purge_then_redirect: null,
  explain_unavailable_no_retry: null,
  update_required_preserve_intent: 'Update now',
  wait_and_reconcile: 'Refresh status',
  show_both_versions: 'Compare versions',
  show_status_and_reconcile: 'Check outcome',
  show_reason_retain_intent: 'Review details',
};

/** Title and description when an unrecognised response is failed closed. */
export const FAIL_CLOSED_TITLE = 'We could not confirm this action';
export const FAIL_CLOSED_DESCRIPTION =
  'We could not confirm what happened. Do not repeat it; ask your administrator if this continues.';

/** Appended only when the caller keeps its unsent work mounted (retainContent). */
export const RETAINED_NOTE = 'Your unsent work is kept below.';

/** States that may keep the caller's unsent work mounted; never revoked or disabled. */
export const RETAINABLE_STATES: readonly ViewState[] = [
  'error',
  'rejected',
  'conflict',
  'indeterminate',
  'reconciling',
  'retained_for_manual_recovery',
  'sign_in_required',
  'update_required',
  'provider_degraded',
];

/** Palette colour for a tone (paired with text and an icon, never alone). */
export const TONE_COLOR: Readonly<Record<ViewTone, string>> = {
  neutral: 'text.secondary',
  info: 'info.main',
  warning: 'warning.main',
  error: 'error.main',
  success: 'success.main',
};
