import * as React from "react";
import MuiAlert, { AlertProps as MuiAlertProps } from "@mui/material/Alert";
import MuiAlertTitle from "@mui/material/AlertTitle";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";

// ─── Variant mapping ──────────────────────────────────────────────────────────
// shadcn variants → MUI severity
// "default"     → "info"
// "destructive" → "error"
// "success"     → "success"
// Any unknown variant falls back to "info".

type ShadcnVariant = "default" | "destructive" | "success";

function toMuiSeverity(variant?: ShadcnVariant): MuiAlertProps["severity"] {
  switch (variant) {
    case "destructive":
      return "error";
    case "success":
      return "success";
    case "default":
    default:
      return "info";
  }
}

// ─── Alert ────────────────────────────────────────────────────────────────────

export type AlertProps = Omit<MuiAlertProps, "severity" | "variant"> & {
  /** shadcn-compatible variant — mapped to MUI severity internally */
  variant?: ShadcnVariant;
  className?: string;
};

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant, sx, children, ...props }, ref) => (
    <MuiAlert
      ref={ref}
      severity={toMuiSeverity(variant)}
      className={className}
      sx={{
        width: "100%",
        borderRadius: 1,
        p: { xs: "20px", sm: "16px" },
        ...sx,
      }}
      {...props}
    >
      {children}
    </MuiAlert>
  ),
);
Alert.displayName = "Alert";

// ─── AlertTitle ───────────────────────────────────────────────────────────────

export type AlertTitleProps = React.ComponentPropsWithoutRef<typeof MuiAlertTitle> & {
  className?: string;
};

const AlertTitle = React.forwardRef<HTMLDivElement, AlertTitleProps>(
  ({ className, sx, ...props }, ref) => (
    <MuiAlertTitle
      ref={ref}
      className={className}
      sx={{
        fontWeight: 500,
        fontSize: { xs: "1rem", sm: "0.875rem" },
        lineHeight: 1,
        letterSpacing: "-0.01em",
        mb: { xs: 1, sm: 0.5 },
        ...sx,
      }}
      {...props}
    />
  ),
);
AlertTitle.displayName = "AlertTitle";

// ─── AlertDescription ─────────────────────────────────────────────────────────

/**
 * Renders a MUI Typography, so `sx` is the natural styling prop here — Alert
 * and AlertTitle above both accept and MERGE it. AlertDescription was left
 * typed as plain div attributes in the MUI migration, so every `sx` call site
 * was a type error, and the spread put the caller's `sx` AFTER the base one,
 * silently dropping `lineHeight`. Merging (array form, which tolerates the
 * callback/array shapes SxProps allows) keeps the base and the override.
 */
export type AlertDescriptionProps = React.HTMLAttributes<HTMLDivElement> & {
  className?: string;
  sx?: SxProps<Theme>;
};

const AlertDescription = React.forwardRef<HTMLDivElement, AlertDescriptionProps>(
  ({ className, children, sx, ...props }, ref) => (
    <Typography
      ref={ref}
      component="div"
      variant="body2"
      className={className}
      sx={[{ lineHeight: 1.6 }, ...(Array.isArray(sx) ? sx : [sx])]}
      {...props}
    >
      {children}
    </Typography>
  ),
);
AlertDescription.displayName = "AlertDescription";

export { Alert, AlertTitle, AlertDescription };
