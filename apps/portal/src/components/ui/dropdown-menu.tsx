/**
 * Dropdown Menu Component
 * Migrated from Chakra UI to MUI
 */

import Menu from "@mui/material/Menu";
import { onActivate } from "@/lib/a11y/activate";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import ListSubheader from "@mui/material/ListSubheader";
import Box from "@mui/material/Box";
import * as React from "react";

interface DropdownMenuContextType {
  anchorEl: HTMLElement | null;
  setAnchorEl: (el: HTMLElement | null) => void;
  isOpen: boolean;
  onClose: () => void;
}

const DropdownMenuContext = React.createContext<DropdownMenuContextType>({
  anchorEl: null,
  setAnchorEl: () => {},
  isOpen: false,
  onClose: () => {},
});

export const DropdownMenu = ({ children }: { children: React.ReactNode }) => {
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);
  const isOpen = Boolean(anchorEl);
  const onClose = () => setAnchorEl(null);

  return (
    <DropdownMenuContext.Provider value={{ anchorEl, setAnchorEl, isOpen, onClose }}>
      {children}
    </DropdownMenuContext.Provider>
  );
};

export const DropdownMenuTrigger = ({ children, asChild, ...props }: { children: React.ReactNode; asChild?: boolean }) => {
  const { setAnchorEl } = React.useContext(DropdownMenuContext);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<React.HTMLAttributes<HTMLElement>>, {
      onClick: handleClick,
    });
  }

  return (
    <Box component="span" onClick={handleClick} {...props} role="button" tabIndex={0} onKeyDown={onActivate(() => handleClick())}>
      {children}
    </Box>
  );
};

export const DropdownMenuContent = ({ children, className, ...props }: { children: React.ReactNode; className?: string }) => {
  const { anchorEl, isOpen, onClose } = React.useContext(DropdownMenuContext);

  return (
    <Menu
      anchorEl={anchorEl}
      open={isOpen}
      onClose={onClose}
      className={className}
      {...props}
    >
      {children}
    </Menu>
  );
};

export const DropdownMenuItem = ({ children, onSelect, onClick, className, ...props }: { 
  children: React.ReactNode; 
  onSelect?: () => void;
  onClick?: () => void;
  className?: string;
}) => {
  const { onClose } = React.useContext(DropdownMenuContext);
  
  const handleClick = () => {
    onSelect?.();
    onClick?.();
    onClose();
  };

  return (
    <MenuItem onClick={handleClick} className={className} {...props}>
      {children}
    </MenuItem>
  );
};

export const DropdownMenuSeparator = () => <Divider />;

export const DropdownMenuLabel = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <ListSubheader className={className}>{children}</ListSubheader>
);

export const DropdownMenuGroup = ({ children }: { children: React.ReactNode }) => <>{children}</>;

export const DropdownMenuSub = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const DropdownMenuSubTrigger = DropdownMenuItem;
export const DropdownMenuSubContent = DropdownMenuContent;
export const DropdownMenuCheckboxItem = DropdownMenuItem;
export const DropdownMenuRadioItem = DropdownMenuItem;
export const DropdownMenuRadioGroup = DropdownMenuGroup;

export const DropdownMenuShortcut = ({ children }: { children: React.ReactNode }) => (
  <Box component="span" sx={{ ml: 'auto', opacity: 0.6, fontSize: '0.75rem' }}>{children}</Box>
);
