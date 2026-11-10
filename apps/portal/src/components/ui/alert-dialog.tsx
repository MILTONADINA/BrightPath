import MuiDialog from "@mui/material/Dialog";
import MuiDialogTitle from "@mui/material/DialogTitle";
import MuiDialogContent from "@mui/material/DialogContent";
import MuiDialogActions from "@mui/material/DialogActions";
import MuiDialogContentText from "@mui/material/DialogContentText";
import Button from "@mui/material/Button";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";

// ── Context ──────────────────────────────────────────────────────────────────

interface AlertDialogContextType {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const AlertDialogContext = React.createContext<AlertDialogContextType>({
  open: false,
  onOpenChange: () => {},
});

// ── AlertDialog (root) ───────────────────────────────────────────────────────

export interface AlertDialogProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
}

export const AlertDialog: React.FC<AlertDialogProps> = ({
  children,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
}) => {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const handleOpenChange = React.useCallback(
    (value: boolean) => {
      if (!isControlled) setInternalOpen(value);
      onOpenChange?.(value);
    },
    [isControlled, onOpenChange]
  );

  return (
    <AlertDialogContext.Provider value={{ open, onOpenChange: handleOpenChange }}>
      {children}
    </AlertDialogContext.Provider>
  );
};

// ── AlertDialogTrigger ───────────────────────────────────────────────────────

export interface AlertDialogTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export const AlertDialogTrigger = React.forwardRef<
  HTMLButtonElement,
  AlertDialogTriggerProps
>(({ children, asChild }, ref) => {
  const { onOpenChange } = React.useContext(AlertDialogContext);

  const handleClick = () => onOpenChange(true);

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(
      children as React.ReactElement<React.HTMLAttributes<HTMLElement>>,
      { onClick: handleClick }
    );
  }

  return (
    <button ref={ref} type="button" onClick={handleClick}>
      {children}
    </button>
  );
});

AlertDialogTrigger.displayName = "AlertDialogTrigger";

// ── AlertDialogContent ───────────────────────────────────────────────────────
// Renders the MUI Dialog shell; children are the header/footer/body sub-parts

export interface AlertDialogContentProps {
  children: React.ReactNode;
  className?: string;
}

export const AlertDialogContent = React.forwardRef<
  HTMLDivElement,
  AlertDialogContentProps
>(({ children, className }, ref) => {
  const { open, onOpenChange } = React.useContext(AlertDialogContext);

  return (
    <MuiDialog
      open={open}
      onClose={() => onOpenChange(false)}
      aria-labelledby="alert-dialog-title"
      aria-describedby="alert-dialog-description"
      ref={ref}
      className={className}
    >
      {children}
    </MuiDialog>
  );
});

AlertDialogContent.displayName = "AlertDialogContent";

// ── AlertDialogHeader ────────────────────────────────────────────────────────

export interface AlertDialogHeaderProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const AlertDialogHeader: React.FC<AlertDialogHeaderProps> = ({
  children,
  className,
  sx,
}) => (
  <MuiDialogTitle id="alert-dialog-title" className={className} sx={sx}>
    {children}
  </MuiDialogTitle>
);

// ── AlertDialogTitle ─────────────────────────────────────────────────────────

export interface AlertDialogTitleProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const AlertDialogTitle = React.forwardRef<
  HTMLHeadingElement,
  AlertDialogTitleProps
>(({ children, className, sx }, ref) => (
  <MuiDialogTitle ref={ref} id="alert-dialog-title" className={className} sx={sx}>
    {children}
  </MuiDialogTitle>
));

AlertDialogTitle.displayName = "AlertDialogTitle";

// ── AlertDialogDescription ───────────────────────────────────────────────────

export interface AlertDialogDescriptionProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const AlertDialogDescription = React.forwardRef<
  HTMLParagraphElement,
  AlertDialogDescriptionProps
>(({ children, className, sx }, ref) => (
  <MuiDialogContent>
    <MuiDialogContentText
      ref={ref}
      id="alert-dialog-description"
      className={className}
      sx={sx}
    >
      {children}
    </MuiDialogContentText>
  </MuiDialogContent>
));

AlertDialogDescription.displayName = "AlertDialogDescription";

// ── AlertDialogFooter ────────────────────────────────────────────────────────

export interface AlertDialogFooterProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const AlertDialogFooter: React.FC<AlertDialogFooterProps> = ({
  children,
  className,
  sx,
}) => (
  <MuiDialogActions className={className} sx={sx}>
    {children}
  </MuiDialogActions>
);

// ── AlertDialogAction ────────────────────────────────────────────────────────

/**
 * The confirm button of an alert dialog is frequently DESTRUCTIVE ("Delete
 * all users", "Reject request"). The palette was hard-coded to `primary`, so
 * call sites reached for `sx={{ bgcolor: 'error.main', color:
 * 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}` — a prop this
 * wrapper never accepted (it typed only native button attributes), and a
 * hand-rolled re-statement of what `color="error"` already means. Forwarding
 * MUI's own `color` keeps contrast text, hover shade and focus ring coming
 * from the theme.
 *
 * `color` is omitted from the native attribute set: HTML's deprecated `color`
 * attribute is an arbitrary string and would widen the MUI union away.
 */
type AlertDialogActionColor = React.ComponentProps<typeof Button>["color"];

export interface AlertDialogActionProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  children: React.ReactNode;
  className?: string;
  /** MUI palette role for the confirm button. Defaults to `primary`. */
  color?: AlertDialogActionColor;
  sx?: SxProps<Theme>;
}

export const AlertDialogAction = React.forwardRef<
  HTMLButtonElement,
  AlertDialogActionProps
>(({ children, onClick, className, color = "primary", sx, ...props }, ref) => {
  const { onOpenChange } = React.useContext(AlertDialogContext);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    onOpenChange(false);
  };

  return (
    <Button
      ref={ref}
      onClick={handleClick}
      variant="contained"
      color={color}
      className={className}
      sx={sx}
      {...props}
    >
      {children}
    </Button>
  );
});

AlertDialogAction.displayName = "AlertDialogAction";

// ── AlertDialogCancel ────────────────────────────────────────────────────────

/**
 * Same `color` omission as AlertDialogAction: the native attribute's `string`
 * type reached the MUI Button through the spread and matched none of its
 * overloads. The cancel button stays deliberately neutral, so no replacement
 * prop is offered here.
 */
export interface AlertDialogCancelProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const AlertDialogCancel = React.forwardRef<
  HTMLButtonElement,
  AlertDialogCancelProps
>(({ children, onClick, className, sx, ...props }, ref) => {
  const { onOpenChange } = React.useContext(AlertDialogContext);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    onOpenChange(false);
  };

  return (
    <Button
      ref={ref}
      onClick={handleClick}
      variant="outlined"
      color="inherit"
      className={className}
      sx={sx}
      {...props}
    >
      {children}
    </Button>
  );
});

AlertDialogCancel.displayName = "AlertDialogCancel";
