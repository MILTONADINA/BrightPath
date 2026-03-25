/**
 * Dialog Component — MUI-based implementation
 * Replaces shadcn/Radix UI dialog with MUI equivalents.
 * Exports the same names as the previous shadcn version for drop-in compatibility.
 */

import * as React from "react";
import MuiDialog from "@mui/material/Dialog";
import MuiDialogTitle from "@mui/material/DialogTitle";
import MuiDialogContent from "@mui/material/DialogContent";
import MuiDialogActions from "@mui/material/DialogActions";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";

// ---------------------------------------------------------------------------
// Context — shared open/close state between Dialog, DialogTrigger, DialogClose
// ---------------------------------------------------------------------------

interface DialogContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const DialogContext = React.createContext<DialogContextValue>({
  open: false,
  setOpen: () => undefined,
});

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
// DialogTrigger — renders its child (or a wrapper div) and opens the dialog
// ---------------------------------------------------------------------------

export interface DialogTriggerProps {
  children: React.ReactNode;
  /** When true, merges props into the single child element instead of wrapping */
  asChild?: boolean;
  className?: string;
  onClick?: React.MouseEventHandler;
}

export const DialogTrigger = ({
  children,
  asChild,
  className,
  onClick,
  ...rest
}: DialogTriggerProps) => {
  const { setOpen } = React.useContext(DialogContext);

  const handleClick: React.MouseEventHandler = (e) => {
    onClick?.(e);
    setOpen(true);
  };

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<
      React.HTMLAttributes<HTMLElement>
    >;
    return React.cloneElement(child, {
      ...rest,
      className: [child.props.className, className].filter(Boolean).join(" ") || undefined,
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        (child.props.onClick as React.MouseEventHandler<HTMLElement> | undefined)?.(e);
        handleClick(e);
      },
    });
  }

  const handleKeyDown: React.KeyboardEventHandler = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick(e as unknown as React.MouseEvent);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={className}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {children}
    </div>
  );
};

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
}

export const DialogHeader = ({ children, className }: DialogHeaderProps) => (
  <Box
    className={className}
    sx={{
      display: "flex",
      flexDirection: "column",
      gap: 0.5,
      px: 3,
      pt: 3,
      pb: 1,
    }}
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
  sx?: object;
}

export const DialogTitle = ({ children, className, sx }: DialogTitleProps) => (
  <MuiDialogTitle
    className={className}
    sx={{ p: 0, fontSize: "1.125rem", fontWeight: 600, lineHeight: 1.4, ...sx }}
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
}

export const DialogDescription = ({
  children,
  className,
}: DialogDescriptionProps) => (
  <Typography
    variant="body2"
    className={className}
    sx={{ color: "text.secondary", mt: 0.5 }}
  >
    {children}
  </Typography>
);

// ---------------------------------------------------------------------------
// DialogClose — icon button (or custom child) that closes the dialog
// ---------------------------------------------------------------------------

export interface DialogCloseProps {
  children?: React.ReactNode;
  /** When true, merges close behaviour into the single child element */
  asChild?: boolean;
  className?: string;
  onClick?: React.MouseEventHandler;
}

export const DialogClose = ({
  children,
  asChild,
  className,
  onClick,
  ...rest
}: DialogCloseProps) => {
  const { setOpen } = React.useContext(DialogContext);

  const handleClick: React.MouseEventHandler = (e) => {
    onClick?.(e);
    setOpen(false);
  };

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<
      React.HTMLAttributes<HTMLElement>
    >;
    return React.cloneElement(child, {
      ...rest,
      className: [child.props.className, className].filter(Boolean).join(" ") || undefined,
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        (child.props.onClick as React.MouseEventHandler<HTMLElement> | undefined)?.(e);
        handleClick(e);
      },
    });
  }

  // Default: render a close icon button (matches the original DialogClose design)
  return (
    <IconButton
      aria-label="close"
      className={className}
      onClick={handleClick}
      sx={{
        position: "absolute",
        right: 8,
        top: 8,
        color: "text.secondary",
      }}
      {...rest}
    >
      {children ?? <CloseIcon />}
    </IconButton>
  );
};

// ---------------------------------------------------------------------------
// DialogBody — alias for MuiDialogContent (kept for backward compat)
// ---------------------------------------------------------------------------

export { default as DialogBody } from "@mui/material/DialogContent";
