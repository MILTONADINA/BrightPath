import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { useLmsCapability } from "@/hooks/useLmsCapabilities";
import type { LmsCapabilityName } from "@/lib/api/lms/capabilities";

export const LMS_CAPABILITY_DENIED_TEXT =
  "This feature is not available for your school yet.";
export const LMS_CAPABILITY_ERROR_TEXT =
  "We could not check which features are available. Try again.";

interface LmsCapabilityGateProps {
  /** The one separately-enabled LMS capability the children need (FR-001). */
  capability: LmsCapabilityName;
  children: ReactNode;
  /**
   * `section` (default) shows a loading skeleton, a neutral denied state and an
   * error alert. `inline` is for navigation entries: it renders nothing unless
   * the capability is enabled, so a disabled feature is simply absent.
   */
  variant?: "section" | "inline";
}

/**
 * FR-001 / US-66.1: renders `children` only when the tenant release profile
 * enables `capability`. The denied state never says whether any material,
 * course or school record exists, and enabling one capability never shows a
 * surface that needs another. The backend still refuses every disabled
 * operation (404 RELEASE.OPERATION.DISABLED); this gate only avoids offering it.
 */
export function LmsCapabilityGate({
  capability,
  children,
  variant = "section",
}: LmsCapabilityGateProps) {
  const { isCapabilityEnabled, isPending, isError, refetch } =
    useLmsCapability(capability);

  if (isCapabilityEnabled) return <>{children}</>;
  if (variant === "inline") return null;

  if (isPending) {
    return (
      <Box
        role="status"
        aria-live="polite"
        aria-label="Checking feature availability"
        sx={{ display: "flex", flexDirection: "column", gap: 1.5, py: 2 }}
      >
        <Skeleton variant="rounded" height={32} sx={{ maxWidth: 280 }} />
        <Skeleton variant="rounded" height={96} />
      </Box>
    );
  }

  if (isError) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => { void refetch(); }}>
            Retry
          </Button>
        }
        sx={{ my: 2 }}
      >
        {LMS_CAPABILITY_ERROR_TEXT}
      </Alert>
    );
  }

  return (
    <Box
      role="status"
      sx={{
        py: 6,
        px: 2,
        textAlign: "center",
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
      }}
    >
      <Typography variant="body1" color="text.secondary">
        {LMS_CAPABILITY_DENIED_TEXT}
      </Typography>
    </Box>
  );
}

export default LmsCapabilityGate;
