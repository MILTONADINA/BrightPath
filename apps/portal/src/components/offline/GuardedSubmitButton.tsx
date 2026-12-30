import { Button, type ButtonProps } from "@mui/material";
import { OfflineSubmitGuard } from "./OfflineSubmitGuard";
import { useOfflineFormBoundary } from "./OfflineFormBoundary.helpers";

/**
 * Submit button guarded by the offline boundary (feature 27 FR-006, US-27.2;
 * BP-PORTAL-OFFLINE-BOUNDARY-001).
 *
 * While offline it is disabled with the accessible explanation and nothing
 * is queued or saved. On reconnect it is enabled again and a click is a new
 * online action (the form's own backendApi mutation); it never fires on its
 * own. Inside an OfflineFormBoundary it follows the boundary's connectivity
 * reading; outside one it reads the browser.
 */

export interface GuardedSubmitButtonProps extends Omit<ButtonProps, "type"> {
  /** Overrides the connectivity reading (tests). */
  readonly online?: boolean;
  readonly type?: "submit" | "button";
}

export function GuardedSubmitButton({ online, disabled = false, type = "submit", ...rest }: GuardedSubmitButtonProps) {
  const boundary = useOfflineFormBoundary();
  const isOnline = online ?? boundary?.online;
  return (
    <OfflineSubmitGuard online={isOnline} disabled={disabled}>
      {({ disabled: guardedDisabled, describedBy }) => (
        <Button
          {...rest}
          type={type}
          disabled={guardedDisabled}
          aria-describedby={[rest["aria-describedby"], describedBy].filter(Boolean).join(" ") || undefined}
          data-offline-guarded="true"
        />
      )}
    </OfflineSubmitGuard>
  );
}
