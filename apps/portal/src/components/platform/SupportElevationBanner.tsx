/**
 * Support Elevation Banner (feature 82, FR-011)
 *
 * Platform/support access is time-bound: the banner shows the remaining time
 * (announced politely via aria-live at minute granularity) and, once the
 * server-clocked expiry passes or NestJS answers AUTH.SUPPORT_ELEVATION.EXPIRED,
 * switches to an expired state that blocks every action behind it. Ending the
 * session stays available. A missing expiry is treated as expired: a null
 * `expires_at` is never non-expiring.
 *
 * Status is conveyed by text and icon, never by colour alone.
 */

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import TimerIcon from "@mui/icons-material/Timer";
import TimerOffIcon from "@mui/icons-material/TimerOff";
import { backendApi } from "@/lib/api/backendApi";
import { invalidateSessionRoles } from "@/lib/auth/session-roles";
import { notifyFinanceAuthorityChanged } from "@/lib/finance-authority-cache";
import { subscribeSupportElevationExpired } from "@/lib/api/step-up-signal";

/* ---------------------------------------------------------------------------
 * Session-scoped elevation state (same sessionStorage keys as
 * lib/auth/impersonation.ts, plus the mandatory server expiry).
 * ------------------------------------------------------------------------- */

export const SUPPORT_ELEVATION_KEYS = Object.freeze({
  token: "impersonation_token",
  sessionId: "impersonation_session_id",
  originalUserId: "original_user_id",
  targetName: "impersonation_target_name",
  expiresAt: "impersonation_expires_at",
  endIntent: "impersonation_end_intent",
});

export interface SupportElevationStartResponse {
  session: {
    id: string;
    admin_id?: string;
    target_user_id: string;
    target_tenant_id?: string | null;
    started_at: string;
    expires_at: string | null;
  };
  token: string;
}

export function readSupportElevationExpiry(): string | null {
  try {
    return sessionStorage.getItem(SUPPORT_ELEVATION_KEYS.expiresAt);
  } catch {
    return null;
  }
}

export function storeSupportElevation(data: SupportElevationStartResponse, targetName: string): void {
  sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.token, data.token);
  sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.sessionId, data.session.id);
  if (data.session.admin_id) {
    sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.originalUserId, data.session.admin_id);
  }
  sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.targetName, targetName);
  if (data.session.expires_at) {
    sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.expiresAt, data.session.expires_at);
  } else {
    sessionStorage.removeItem(SUPPORT_ELEVATION_KEYS.expiresAt);
  }
  // Impersonation start changes the effective principal: re-read the roles.
  invalidateSessionRoles();
  notifyFinanceAuthorityChanged();
}

export function clearSupportElevation(): void {
  for (const key of Object.values(SUPPORT_ELEVATION_KEYS)) sessionStorage.removeItem(key);
  // Impersonation end: the elevated roles must not linger in the session read.
  invalidateSessionRoles();
  notifyFinanceAuthorityChanged();
}

/**
 * Ends the support session. Idempotent: the Idempotency-Key header and body
 * intent_id are the same value and survive a retry of the same end intent.
 * Local state is cleared only after the authoritative end succeeds.
 */
export async function endSupportElevation(sessionId: string): Promise<void> {
  let intentId = sessionStorage.getItem(SUPPORT_ELEVATION_KEYS.endIntent);
  if (!intentId) {
    intentId = crypto.randomUUID();
    sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.endIntent, intentId);
  }
  await backendApi.post(
    `/auth/impersonation/${encodeURIComponent(sessionId)}/end`,
    { intent_id: intentId },
    { headers: { "Idempotency-Key": intentId } },
  );
  clearSupportElevation();
}

/* ---------------------------------------------------------------------------
 * Pure time helpers
 * ------------------------------------------------------------------------- */

/** Milliseconds remaining; 0 when expired, missing or unparseable. */
export function remainingMs(expiresAt: string | null | undefined, now: number): number {
  if (!expiresAt) return 0;
  const end = Date.parse(expiresAt);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, end - now);
}

export function formatRemaining(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Coarse announcement text so screen readers are not flooded every second. */
export function announcement(ms: number): string {
  if (ms <= 0) return "Support access has expired. Actions are blocked.";
  const minutes = Math.ceil(ms / 60000);
  return minutes <= 1
    ? "Less than 1 minute of support access remains."
    : `${minutes} minutes of support access remain.`;
}

/* ---------------------------------------------------------------------------
 * Banner
 * ------------------------------------------------------------------------- */

export interface SupportElevationBannerProps {
  targetName: string;
  /** Server-clocked expiry (ISO). Null or missing means expired. */
  expiresAt: string | null;
  onExit: () => void;
  exiting?: boolean;
  /** Injected for tests. */
  now?: () => number;
}

export const SUPPORT_ELEVATION_BANNER_HEIGHT = 40;

export function SupportElevationBanner({
  targetName,
  expiresAt,
  onExit,
  exiting = false,
  now = Date.now,
}: SupportElevationBannerProps) {
  const [currentTime, setCurrentTime] = useState(() => now());
  const [serverExpired, setServerExpired] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(now()), 1000);
    return () => clearInterval(interval);
  }, [now]);

  useEffect(() => subscribeSupportElevationExpired(() => setServerExpired(true)), []);

  // A new elevation (new expiry) clears a previous server-expired verdict.
  useEffect(() => setServerExpired(false), [expiresAt]);

  const left = serverExpired ? 0 : remainingMs(expiresAt, currentTime);
  const expired = left <= 0;
  // Text changes only at minute granularity, so aria-live announces rarely.
  const spoken = announcement(left);

  return (
    <>
      <Box
        role="region"
        aria-label="Support access"
        data-testid="support-elevation-banner"
        data-state={expired ? "expired" : "active"}
        sx={{
          position: "fixed", top: 0, left: 0, right: 0, zIndex: 1400,
          minHeight: SUPPORT_ELEVATION_BANNER_HEIGHT, px: 2, py: 1,
          bgcolor: expired ? "error.main" : "warning.main",
          color: expired ? "error.contrastText" : "warning.contrastText",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, maxWidth: "80rem", mx: "auto" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
            {expired ? <TimerOffIcon aria-hidden /> : <TimerIcon aria-hidden />}
            <Typography component="span" sx={{ fontWeight: 500, fontSize: { xs: "0.875rem", sm: "1rem" } }}>
              {expired ? "Support access expired" : "Support access"}: <strong>{targetName}</strong>
            </Typography>
            {!expired && (
              <Typography component="span" aria-hidden sx={{ fontVariantNumeric: "tabular-nums" }}>
                {formatRemaining(left)} left
              </Typography>
            )}
            <Typography component="span" sx={{ display: { xs: "none", sm: "inline" }, fontSize: "0.875rem" }}>
              All actions are logged
            </Typography>
          </Box>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            onClick={onExit}
            disabled={exiting}
            startIcon={<CloseIcon />}
          >
            {exiting ? "Exiting..." : "Exit support access"}
          </Button>
        </Box>
        <Box
          aria-live="polite"
          aria-atomic="true"
          data-testid="support-elevation-live"
          sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}
        >
          {spoken}
        </Box>
      </Box>

      {expired && (
        <Box
          data-testid="support-elevation-expired-blocker"
          sx={{
            position: "fixed", inset: 0, top: SUPPORT_ELEVATION_BANNER_HEIGHT, zIndex: 1399,
            bgcolor: "rgba(0,0,0,0.55)", display: "grid", placeItems: "center", p: 2,
          }}
        >
          <Box role="alert" sx={{ bgcolor: "background.paper", color: "text.primary", p: 3, borderRadius: 2, maxWidth: 420 }}>
            <Typography variant="h6" component="h2" gutterBottom>
              Support access has expired
            </Typography>
            <Typography variant="body2">
              Actions are blocked. Exit support access and start a new, approved session if you still need it.
            </Typography>
          </Box>
        </Box>
      )}
    </>
  );
}

export default SupportElevationBanner;
