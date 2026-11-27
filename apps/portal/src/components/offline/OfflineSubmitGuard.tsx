import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Box, Typography } from "@mui/material";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

/**
 * Offline submit guard (feature 27 FR-006, US-27.2, Screen Requirements;
 * BP-PORTAL-OFFLINE-BOUNDARY-001).
 *
 * The portal is online-only in release 1 (LB-18, O-27-2): while offline, the
 * wrapped submit control is disabled and an explanation is linked to it with
 * aria-describedby, in text rather than colour. Nothing is queued, saved or
 * replayed; when the connection returns the control is simply enabled again
 * and the user submits as a new online action.
 *
 * Children are either one element (it receives `disabled` and
 * `aria-describedby`) or a render function for controls that need more.
 */

export interface OfflineSubmitGuardRenderProps {
  readonly disabled: boolean;
  readonly describedBy: string | undefined;
}

export interface OfflineSubmitGuardProps {
  readonly children: ReactElement<{ disabled?: boolean; "aria-describedby"?: string }> | ((props: OfflineSubmitGuardRenderProps) => ReactNode);
  /** Overrides the browser connectivity reading (tests). */
  readonly online?: boolean;
  /** Keeps the control disabled for the caller's own reasons (validation, pending request). */
  readonly disabled?: boolean;
}

export function OfflineSubmitGuard({ children, online, disabled = false }: OfflineSubmitGuardProps) {
  const { t } = useTranslation();
  const browserOnline = useOnlineStatus();
  const isOnline = online ?? browserOnline;
  const explanationId = useId();
  const offline = !isOnline;
  const guarded: OfflineSubmitGuardRenderProps = {
    disabled: offline || disabled,
    describedBy: offline ? explanationId : undefined,
  };

  let control: ReactNode;
  if (typeof children === "function") {
    control = children(guarded);
  } else if (isValidElement(children)) {
    const existing = children.props["aria-describedby"];
    const describedBy = [existing, guarded.describedBy].filter(Boolean).join(" ") || undefined;
    control = cloneElement(children, {
      disabled: guarded.disabled || Boolean(children.props.disabled),
      "aria-describedby": describedBy,
    });
  } else {
    control = null;
  }

  return (
    <Box sx={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
      {control}
      {offline && (
        <Typography
          id={explanationId}
          variant="body2"
          color="text.secondary"
          role="status"
          aria-live="polite"
          data-testid="offline-submit-explanation"
        >
          {t("offlineBoundary.submitGuard.offline")}
        </Typography>
      )}
    </Box>
  );
}
