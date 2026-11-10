/**
 * Dialog Component — MUI-based implementation
 * Replaces shadcn/Radix UI dialog with MUI equivalents.
 * Exports the same names as the previous shadcn version for drop-in compatibility.
 */
import * as React from "react";
import MuiDialog from "@mui/material/Dialog";
import MuiDialogTitle from "@mui/material/DialogTitle";

import MuiDialogActions from "@mui/material/DialogActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { DialogContext } from "./dialog-context";

export { DialogContext } from "./dialog-context";
export type { DialogContextValue } from "./dialog-context";

// ---------------------------------------------------------------------------
// Context — shared open/close state between Dialog, DialogTrigger, DialogClose
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Dialog (root)
// ---------------------------------------------------------------------------

export interface DialogProps {
  children: React.ReactNode;
  /** Controlled open state */
  open?: boolean;
  /** Called when MUI requests the dialog to close, or DialogClose/overlay is clicked */
  onOpenChange?: (open: boolean) => void;
  /** Default open state for uncontrolled usage */
  defaultOpen?: boolean;
  className?: string;
}

export const Dialog = ({
  children,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
  // className is intentionally unused at the root — MUI Dialog does not accept it
  // on the outer wrapper in a meaningful way; pass sx via DialogContent if needed
  className: _className,
}: DialogProps) => {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  return (
    <DialogContext.Provider value={{ open, setOpen }}>
      {/*
        We render children (DialogTrigger etc.) outside MuiDialog.
        MuiDialog itself is rendered inside DialogContent so it can receive
        the full children tree as its body.  See DialogContent below.
      */}
      {children}
    </DialogContext.Provider>
  );
};

// ---------------------------------------------------------------------------
// DialogPortal — no-op shim; MUI Dialog already uses a Portal internally
// ---------------------------------------------------------------------------

export interface DialogPortalProps {
  children: React.ReactNode;
  className?: string;
}

export const DialogPortal = ({ children }: DialogPortalProps) => {
  return <>{children}</>;
};

// ---------------------------------------------------------------------------
// DialogOverlay — no-op shim; MUI Dialog renders its own backdrop
// ---------------------------------------------------------------------------

export interface DialogOverlayProps {
  className?: string;
}

export const DialogOverlay = (_props: DialogOverlayProps) => null;

// ---------------------------------------------------------------------------
// DialogTrigger — re-exported from DialogTriggerClose for size reduction
// ---------------------------------------------------------------------------

export { DialogTrigger } from "./DialogTriggerClose";
export type { DialogTriggerProps } from "./DialogTriggerClose";

// ---------------------------------------------------------------------------
// DialogContent — the MUI Dialog wrapper that renders modal chrome + children
// ---------------------------------------------------------------------------

export interface DialogContentProps {
  children: React.ReactNode;
  className?: string;
  /** MUI Dialog maxWidth */
  maxWidth?: "xs" | "sm" | "md" | "lg" | "xl" | false;
  /** MUI Dialog fullWidth */
  fullWidth?: boolean;
  sx?: SxProps<Theme>;
}

export const DialogContent = ({
  children,
  className,
  maxWidth = "sm",
  fullWidth = true,
  ...rest
}: DialogContentProps) => {
  const { open, setOpen } = React.useContext(DialogContext);

  return (
    <MuiDialog
      open={open}
      onClose={() => setOpen(false)}
      maxWidth={maxWidth}
      fullWidth={fullWidth}
      className={className}
      {...rest}
    >
      {children}
    </MuiDialog>
  );
};

// ---------------------------------------------------------------------------
// DialogHeader — flex column container for title + description
// ---------------------------------------------------------------------------

export interface DialogHeaderProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const DialogHeader = ({ children, className, sx }: DialogHeaderProps) => (
  <Box
    className={className}
    sx={[
      {
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        px: 3,
        pt: 3,
        pb: 1,
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    {children}
  </Box>
);

// ---------------------------------------------------------------------------
// DialogFooter — MUI DialogActions (right-aligned buttons)
// ---------------------------------------------------------------------------

export interface DialogFooterProps {
  children: React.ReactNode;
  className?: string;
  sx?: object;
}

export const DialogFooter = ({ children, className, sx }: DialogFooterProps) => (
  <MuiDialogActions className={className} sx={sx}>
    {children}
  </MuiDialogActions>
);

// ---------------------------------------------------------------------------
// DialogTitle — MUI DialogTitle
// ---------------------------------------------------------------------------

export interface DialogTitleProps {
  children: React.ReactNode;
  className?: string;
  id?: string;
  sx?: SxProps<Theme>;
}

export const DialogTitle = ({ children, className, id, sx }: DialogTitleProps) => (
  <MuiDialogTitle
    id={id}
    className={className}
    sx={[
      { p: 0, fontSize: "1.125rem", fontWeight: 600, lineHeight: 1.4 },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    {children}
  </MuiDialogTitle>
);

// ---------------------------------------------------------------------------
// DialogDescription — muted body2 text beneath the title
// ---------------------------------------------------------------------------

export interface DialogDescriptionProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
  id?: string;
}

export const DialogDescription = ({
  children,
  className,
  sx,
  id,
}: DialogDescriptionProps) => (
  <Typography
    variant="body2"
    id={id}
    className={className}
    sx={[{ color: "text.secondary", mt: 0.5 }, ...(Array.isArray(sx) ? sx : [sx])]}
  >
    {children}
  </Typography>
);

// ---------------------------------------------------------------------------
// DialogClose — re-exported from DialogTriggerClose for size reduction
// ---------------------------------------------------------------------------

export { DialogClose } from "./DialogTriggerClose";
export type { DialogCloseProps } from "./DialogTriggerClose";

// ---------------------------------------------------------------------------
// DialogBody — alias for MuiDialogContent (kept for backward compat)
// ---------------------------------------------------------------------------

export { default as DialogBody } from "@mui/material/DialogContent";
