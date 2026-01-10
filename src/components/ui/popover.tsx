/**
 * Popover Component
 * Migrated from Chakra UI to MUI
 */

import MuiPopover from "@mui/material/Popover";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import * as React from "react";

interface PopoverContextType {
  anchorEl: HTMLElement | null;
  setAnchorEl: (el: HTMLElement | null) => void;
  isOpen: boolean;
  onClose: () => void;
}

const PopoverContext = React.createContext<PopoverContextType>({
  anchorEl: null,
  setAnchorEl: () => {},
  isOpen: false,
  onClose: () => {},
});

export interface PopoverProps {
  isOpen?: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const Popover: React.FC<PopoverProps> = ({ children, isOpen, onClose, open, onOpenChange, ...props }) => {
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);
  const [internalOpen, setInternalOpen] = React.useState(false);

  const actualOpen = open !== undefined ? open : (isOpen !== undefined ? isOpen : internalOpen);

  const handleClose = () => {
    setAnchorEl(null);
    setInternalOpen(false);
    onClose?.();
    onOpenChange?.(false);
  };

  return (
    <PopoverContext.Provider value={{ anchorEl, setAnchorEl, isOpen: actualOpen, onClose: handleClose }}>
      {children}
    </PopoverContext.Provider>
  );
};

export const PopoverTrigger = ({ children, asChild, ...props }: { children: React.ReactNode; asChild?: boolean }) => {
  const { setAnchorEl } = React.useContext(PopoverContext);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<React.HTMLAttributes<HTMLElement>>, {
      onClick: handleClick,
    });
  }

  return (
    <Box component="span" onClick={handleClick} {...props}>
      {children}
    </Box>
  );
};

export const PopoverContent = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => {
  const { anchorEl, isOpen, onClose } = React.useContext(PopoverContext);

  return (
    <MuiPopover
      open={isOpen && !!anchorEl}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{
        vertical: 'bottom',
        horizontal: 'left',
      }}
      className={className}
      {...props}
    >
      <Box p={2}>
        {children}
      </Box>
    </MuiPopover>
  );
};

export const PopoverBody = ({ children, ...props }: { children: React.ReactNode }) => (
  <Box {...props}>{children}</Box>
);

export const PopoverHeader = ({ children, ...props }: { children: React.ReactNode }) => (
  <Box fontWeight="bold" mb={1} {...props}>{children}</Box>
);

export const PopoverFooter = ({ children, ...props }: { children: React.ReactNode }) => (
  <Box mt={2} {...props}>{children}</Box>
);

export const PopoverArrow = () => null; // MUI handles arrow internally if needed

export const PopoverCloseButton = ({ onClick, ...props }: { onClick?: () => void }) => {
  const { onClose } = React.useContext(PopoverContext);
  return (
    <IconButton size="small" onClick={onClick || onClose} {...props}>
      <CloseIcon fontSize="small" />
    </IconButton>
  );
};

export const PopoverClose = PopoverCloseButton;
export const PopoverCloseTrigger = PopoverCloseButton;
