/**
 * Dialog Component
 * Migrated from Chakra UI to MUI
 */

import MuiDialog from "@mui/material/Dialog";
import MuiDialogTitle from "@mui/material/DialogTitle";
import MuiDialogContent from "@mui/material/DialogContent";
import MuiDialogActions from "@mui/material/DialogActions";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import * as React from "react";

interface DialogProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const Dialog = ({
  children,
  open,
  onOpenChange,
  ...props
}: DialogProps) => {
  return (
    <MuiDialog 
      open={!!open} 
      onClose={() => onOpenChange?.(false)} 
      {...props}
    >
      {children}
    </MuiDialog>
  );
};

// DialogTrigger with asChild support using React.cloneElement (no Radix dependency)
interface DialogTriggerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  onClick?: () => void;
  asChild?: boolean;
}

export const DialogTrigger = ({
  children,
  onClick,
  asChild,
  ...props
}: DialogTriggerProps) => {
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<{ onClick?: () => void }>, {
      onClick,
      ...props,
    });
  }
  return (
    <div onClick={onClick} {...props}>{children}</div>
  );
};

export const DialogContent = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <MuiDialogContent className={className} {...props}>
    {children}
  </MuiDialogContent>
);

export const DialogHeader = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <MuiDialogTitle className={className} {...props}>
    {children}
  </MuiDialogTitle>
);

export const DialogTitle = MuiDialogTitle;

export const DialogDescription = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={className}>{children}</div>
);

export const DialogFooter = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <MuiDialogActions className={className} {...props}>
    {children}
  </MuiDialogActions>
);

export const DialogBody = MuiDialogContent;

export const DialogClose = ({ onClick, ...props }: { onClick?: () => void }) => (
  <IconButton
    aria-label="close"
    onClick={onClick}
    sx={{
      position: 'absolute',
      right: 8,
      top: 8,
    }}
    {...props}
  >
    <CloseIcon />
  </IconButton>
);
