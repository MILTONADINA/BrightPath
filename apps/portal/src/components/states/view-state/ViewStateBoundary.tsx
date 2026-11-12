/**
 * Feature 41 US-41.3 / FR-005 / FR-006: render one explicit view state.
 *
 * - Every state shows text plus an icon; colour is never the only signal.
 * - One persistent polite live region announces a state only when it changes,
 *   so re-renders never flood assistive technology. Panels carry no
 *   role="alert".
 * - `error` offers a re-read only when the descriptor allows it; an
 *   unrecognised mutation response is failed closed with no button.
 * - `indeterminate` never shows a repeat button, even when onRetry is passed.
 * - Only `committed` uses the success tone and a check icon.
 * - `locked_revoked` never mounts the protected children; onRevoked (purge
 *   then redirect) fires after the locked screen has replaced them.
 * - `empty` reuses the shared EmptyState component.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Button, CircularProgress, Typography, useMediaQuery } from '@mui/material';
import { EmptyState } from '@/components/states/EmptyState';
import type { SafeAction, ViewDescriptor } from './viewState';
import {
  FAIL_CLOSED_DESCRIPTION,
  FAIL_CLOSED_TITLE,
  RETAINABLE_STATES,
  RETAINED_NOTE,
  SAFE_ACTION_LABEL,
  TONE_COLOR,
  VIEW_STATE_PRESENTATION,
} from './viewStatePresentation';

export interface ViewStateEmptyContent {
  /** Truthful cause, e.g. "No sessions have been recorded for this class". */
  title?: string;
  description?: string;
  icon?: ReactNode;
  /** The next authorized action, if the caller's capability projection admits one. */
  action?: { label: string; onClick: () => void };
}

export interface ViewStateBoundaryProps {
  view: ViewDescriptor;
  /** The data; mounted only in states whose presentation shows content. */
  children?: ReactNode;
  /** Accessible name of the view, e.g. "Attendance sessions". */
  label?: string;
  /** Scope and freshness point for `current`, e.g. "Main campus, as of 10:42". */
  freshness?: string;
  /** Last confirmed time for `stale_offline`. */
  lastConfirmedAt?: string;
  /** Age of a device-only pending intent, e.g. "3 minutes". */
  pendingAge?: string;
  /** Loss/revocation boundary of a pending intent, from the owning journey's policy. */
  pendingBoundary?: string;
  /**
   * Keep the caller's unsent work (children) mounted under the panel for a
   * mutation outcome. Ignored for locked_revoked and disabled: protected
   * content is purged and a disabled operation offers no path to success.
   */
  retainContent?: boolean;
  /** Safe, non-disclosing reason for `rejected` or manual recovery. */
  reason?: string;
  empty?: ViewStateEmptyContent;
  onRetry?: () => void;
  onRefresh?: () => void;
  onSignIn?: () => void;
  /** Purge protected content and redirect; called once per entry into the lock. */
  onRevoked?: () => void;
  onUpdate?: () => void;
  onReconcile?: () => void;
  onCheckOutcome?: () => void;
  onCompare?: () => void;
  onReviewDetails?: () => void;
}

/** Visually hidden but exposed to assistive technology. */
const VISUALLY_HIDDEN = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
} as const;

type Handlers = Pick<
  ViewStateBoundaryProps,
  'onRetry' | 'onRefresh' | 'onSignIn' | 'onUpdate' | 'onReconcile' | 'onCheckOutcome' | 'onCompare' | 'onReviewDetails'
>;

/** The callback a safe action invokes; repeat actions require allowsRepeat. */
function handlerFor(action: SafeAction, view: ViewDescriptor, h: Handlers): (() => void) | undefined {
  switch (action) {
    case 'retry_read':
      return view.allowsRepeat ? h.onRetry : undefined;
    case 'retry':
      return view.allowsRepeat ? (h.onRefresh ?? h.onRetry) : undefined;
    case 'sign_in_keep_draft':
      return h.onSignIn;
    case 'update_required_preserve_intent':
      return h.onUpdate;
    case 'wait_and_reconcile':
      return h.onReconcile;
    case 'show_status_and_reconcile':
      return h.onCheckOutcome;
    case 'show_both_versions':
      return h.onCompare;
    case 'show_reason_retain_intent':
      return h.onReviewDetails;
    default:
      return undefined;
  }
}

/** One announcement per state transition; identical re-renders stay silent. */
function useStateAnnouncement(stateKey: string, text: string): string {
  const [announcement, setAnnouncement] = useState('');
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (last.current === stateKey) return;
    last.current = stateKey;
    setAnnouncement(text);
  }, [stateKey, text]);
  return announcement;
}

/** Is the caller's unsent work kept mounted in this state? */
function retainsContent(props: ViewStateBoundaryProps): boolean {
  return props.retainContent === true && RETAINABLE_STATES.includes(props.view.state);
}

/** The title actually displayed, which is also the text announced. */
function displayedTitle(props: ViewStateBoundaryProps): string {
  const { view } = props;
  if (view.state === 'empty' && props.empty?.title) return props.empty.title;
  if (view.safeAction === 'none_fail_closed') return FAIL_CLOSED_TITLE;
  return VIEW_STATE_PRESENTATION[view.state].title;
}

export function ViewStateBoundary(props: ViewStateBoundaryProps) {
  const { view, label, onRevoked } = props;
  const p = VIEW_STATE_PRESENTATION[view.state];
  const announcement = useStateAnnouncement(`${view.state}:${view.safeAction}`, displayedTitle(props));

  const revokedRef = useRef(onRevoked);
  useEffect(() => {
    revokedRef.current = onRevoked;
  });
  useEffect(() => {
    // Runs after the locked panel replaced the protected children.
    if (view.state === 'locked_revoked') revokedRef.current?.();
  }, [view.state]);

  // One outer element and one live region for every state, so the region
  // persists across transitions and announces each change exactly once.
  return (
    <Box
      data-testid="view-state-panel"
      data-state={view.state}
      data-tone={p.tone}
      role={label ? 'group' : undefined}
      aria-label={label}
    >
      <Box role="status" aria-live="polite" aria-atomic="true" sx={VISUALLY_HIDDEN}>
        {announcement}
      </Box>
      <ViewStateBody {...props} />
    </Box>
  );
}

function ViewStateBody(props: ViewStateBoundaryProps) {
  const { view, children } = props;
  const p = VIEW_STATE_PRESENTATION[view.state];
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const Icon = p.icon;

  if (view.state === 'current') {
    return (
      <>
        {props.freshness && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
            {props.freshness}
          </Typography>
        )}
        {children}
      </>
    );
  }

  if (view.state === 'empty') {
    const e = props.empty ?? {};
    return (
      <EmptyState
        icon={e.icon ?? <Icon fontSize="large" aria-hidden />}
        title={e.title ?? p.title}
        description={e.description ?? p.description}
        primaryAction={e.action}
      />
    );
  }

  const color = TONE_COLOR[p.tone];
  const action = handlerFor(view.safeAction, view, props);
  const actionLabel = SAFE_ACTION_LABEL[view.safeAction];
  const keep = retainsContent(props);
  const showChildren = p.showsContent || keep;
  const base = view.safeAction === 'none_fail_closed' ? FAIL_CLOSED_DESCRIPTION : p.description;
  const description = keep ? `${base} ${RETAINED_NOTE}` : base;
  const detail = detailText(props);

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          gap: 2,
          alignItems: 'flex-start',
          p: 2,
          mb: showChildren ? 2 : 0,
          borderLeft: 4,
          borderColor: color,
          borderRadius: 1,
          bgcolor: 'background.paper',
        }}
      >
        <Box sx={{ color, display: 'flex', pt: 0.25 }}>
          {view.state === 'loading' && !reducedMotion ? (
            <CircularProgress size={24} color="inherit" aria-hidden />
          ) : (
            <Icon aria-hidden data-testid={`view-state-icon-${view.state}`} />
          )}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
            {displayedTitle(props)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
          {detail && (
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              {detail}
            </Typography>
          )}
          {action && actionLabel && (
            <Button
              variant="outlined"
              color="inherit"
              onClick={action}
              data-safe-action={view.safeAction}
              sx={{ mt: 1.5, minHeight: 48, minWidth: 48 }}
            >
              {actionLabel}
            </Button>
          )}
        </Box>
      </Box>
      {showChildren && children}
    </>
  );
}

/** Per-state supporting text supplied by the caller. */
function detailText(props: ViewStateBoundaryProps): string | null {
  switch (props.view.state) {
    case 'stale_offline':
      return props.lastConfirmedAt ? `Last confirmed ${props.lastConfirmedAt}.` : 'Last confirmed time unknown.';
    case 'pending_intent': {
      const parts = [
        props.pendingAge ? `Waiting for ${props.pendingAge}.` : null,
        props.pendingBoundary ?? null,
      ].filter((x): x is string => x !== null);
      return parts.length > 0 ? parts.join(' ') : null;
    }
    case 'rejected':
    case 'retained_for_manual_recovery':
      return props.reason ?? null;
    default:
      return null;
  }
}
