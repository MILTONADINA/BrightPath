import MuiDialog from "@mui/material/Dialog";
import MuiDialogTitle from "@mui/material/DialogTitle";
import MuiDialogContent from "@mui/material/DialogContent";
import MuiDialogActions from "@mui/material/DialogActions";
import MuiDialogContentText from "@mui/material/DialogContentText";
import Button from "@mui/material/Button";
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
}

export const AlertDialogHeader: React.FC<AlertDialogHeaderProps> = ({
  children,
  className,
}) => (
  <MuiDialogTitle id="alert-dialog-title" className={className}>
    {children}
  </MuiDialogTitle>
);

// ── AlertDialogTitle ─────────────────────────────────────────────────────────

export interface AlertDialogTitleProps {
  children: React.ReactNode;
  className?: string;
}

export const AlertDialogTitle = React.forwardRef<
  HTMLHeadingElement,
  AlertDialogTitleProps
>(({ children, className }, ref) => (
  <MuiDialogTitle ref={ref} id="alert-dialog-title" className={className}>
    {children}
  </MuiDialogTitle>
));

AlertDialogTitle.displayName = "AlertDialogTitle";

// ── AlertDialogDescription ───────────────────────────────────────────────────

export interface AlertDialogDescriptionProps {
  children: React.ReactNode;
  className?: string;
}

export const AlertDialogDescription = React.forwardRef<
  HTMLParagraphElement,
  AlertDialogDescriptionProps
>(({ children, className }, ref) => (
  <MuiDialogContent>
    <MuiDialogContentText
      ref={ref}
      id="alert-dialog-description"
      className={className}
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
}

export const AlertDialogFooter: React.FC<AlertDialogFooterProps> = ({
  children,
  className,
}) => <MuiDialogActions className={className}>{children}</MuiDialogActions>;

// ── AlertDialogAction ────────────────────────────────────────────────────────

export interface AlertDialogActionProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
}

export const AlertDialogAction = React.forwardRef<
  HTMLButtonElement,
  AlertDialogActionProps
>(({ children, onClick, className, ...props }, ref) => {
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
      color="primary"
      className={className}
      {...props}
    >
      {children}
    </Button>
  );
});

AlertDialogAction.displayName = "AlertDialogAction";

// ── AlertDialogCancel ────────────────────────────────────────────────────────

export interface AlertDialogCancelProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
}

export const AlertDialogCancel = React.forwardRef<
  HTMLButtonElement,
  AlertDialogCancelProps
>(({ children, onClick, className, ...props }, ref) => {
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
      {...props}
    >
      {children}
    </Button>
  );
});

AlertDialogCancel.displayName = "AlertDialogCancel";
