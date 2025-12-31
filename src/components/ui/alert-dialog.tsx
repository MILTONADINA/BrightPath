/**
 * Alert Dialog Component
 * Migrated from Chakra UI to MUI
 */

import MuiDialog from "@mui/material/Dialog";
import MuiDialogTitle from "@mui/material/DialogTitle";
import MuiDialogContent from "@mui/material/DialogContent";
import MuiDialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import * as React from "react";

interface AlertDialogProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const AlertDialog = ({
  children,
  open,
  onOpenChange,
  ...props
}: AlertDialogProps) => {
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

export const AlertDialogTrigger = ({ children, onClick, ...props }: { children: React.ReactNode; onClick?: () => void }) => (
  <div onClick={onClick} {...props}>{children}</div>
);

export const AlertDialogContent = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <MuiDialogContent className={className} {...props}>
    {children}
  </MuiDialogContent>
);

export const AlertDialogHeader = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <MuiDialogTitle className={className} {...props}>
    {children}
  </MuiDialogTitle>
);

export const AlertDialogTitle = MuiDialogTitle;

export const AlertDialogDescription = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={className}>{children}</div>
);

export const AlertDialogFooter = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => (
  <MuiDialogActions className={className} {...props}>
    {children}
  </MuiDialogActions>
);

export const AlertDialogBody = MuiDialogContent;

export const AlertDialogClose = ({ onClick, ...props }: { onClick?: () => void }) => (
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

export const AlertDialogAction = ({ children, onClick, className, ...props }: { children: React.ReactNode; onClick?: () => void; className?: string }) => (
  <Button onClick={onClick} variant="contained" color="primary" className={className} {...props}>
    {children}
  </Button>
);

export const AlertDialogCancel = ({ children, onClick, className, ...props }: { children: React.ReactNode; onClick?: () => void; className?: string }) => (
  <Button onClick={onClick} variant="outlined" color="inherit" className={className} {...props}>
    {children}
  </Button>
);
