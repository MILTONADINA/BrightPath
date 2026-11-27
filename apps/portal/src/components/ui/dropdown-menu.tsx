/**
 * Dropdown Menu Component
 * Migrated from Chakra UI to MUI
 */

import Menu from '@mui/material/Menu';
import { onActivate } from '@/lib/a11y/activate';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import ListSubheader from '@mui/material/ListSubheader';
import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';
import CheckIcon from '@mui/icons-material/Check';
import * as React from 'react';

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

export const DropdownMenuTrigger = ({
  children,
  asChild,
  ...props
}: {
  children: React.ReactNode;
  asChild?: boolean;
  sx?: SxProps<Theme>;
}) => {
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
    <Box
      component="span"
      onClick={handleClick}
      {...props}
      role="button"
      tabIndex={0}
      onKeyDown={(event) =>
        onActivate(() => setAnchorEl(event.currentTarget))(event)
      }
    >
      {children}
    </Box>
  );
};

interface DropdownMenuContentProps {
  children: React.ReactNode;
  className?: string;
  align?: 'start' | 'center' | 'end';
  sx?: SxProps<Theme>;
  'aria-label'?: string;
}

export const DropdownMenuContent = ({
  children,
  className,
  align = 'start',
  ...props
}: DropdownMenuContentProps) => {
  const { anchorEl, isOpen, onClose } = React.useContext(DropdownMenuContext);
  const horizontal = align === 'end' ? 'right' : align === 'start' ? 'left' : 'center';

  return (
    <Menu
      anchorEl={anchorEl}
      open={isOpen}
      onClose={onClose}
      className={className}
      anchorOrigin={{ vertical: 'bottom', horizontal }}
      transformOrigin={{ vertical: 'top', horizontal }}
      {...props}
    >
      {children}
    </Menu>
  );
};

export const DropdownMenuItem = ({
  children,
  onSelect,
  onClick,
  className,
  ...props
}: {
  children: React.ReactNode;
  onSelect?: () => void;
  onClick?: () => void;
  className?: string;
  sx?: SxProps<Theme>;
  disabled?: boolean;
  title?: string;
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

export const DropdownMenuLabel = ({
  children,
  className,
  sx,
}: {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}) => <ListSubheader className={className} sx={sx}>{children}</ListSubheader>;

export const DropdownMenuGroup = ({ children }: { children: React.ReactNode }) => <>{children}</>;

interface DropdownMenuCheckboxItemProps {
  children: React.ReactNode;
  checked?: boolean;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  onSelect?: () => void;
  className?: string;
}

export const DropdownMenuCheckboxItem = ({
  children,
  checked = false,
  disabled,
  onCheckedChange,
  onSelect,
  className,
}: DropdownMenuCheckboxItemProps) => (
  <MenuItem
    role="menuitemcheckbox"
    aria-checked={checked}
    disabled={disabled}
    className={className}
    onClick={() => {
      onCheckedChange?.(!checked);
      onSelect?.();
    }}
  >
    <Box sx={{ width: 24, display: 'inline-flex' }}>
      {checked ? <CheckIcon fontSize="small" /> : null}
    </Box>
    {children}
  </MenuItem>
);

interface DropdownMenuRadioContextValue {
  value?: string;
  onValueChange?: (value: string) => void;
}

const DropdownMenuRadioContext = React.createContext<DropdownMenuRadioContextValue>({});

export const DropdownMenuRadioGroup = ({
  children,
  value,
  onValueChange,
}: {
  children: React.ReactNode;
  value?: string;
  onValueChange?: (value: string) => void;
}) => (
  <DropdownMenuRadioContext.Provider value={{ value, onValueChange }}>
    {children}
  </DropdownMenuRadioContext.Provider>
);

export const DropdownMenuRadioItem = ({
  children,
  value,
  disabled,
}: {
  children: React.ReactNode;
  value: string;
  disabled?: boolean;
}) => {
  const radio = React.useContext(DropdownMenuRadioContext);
  const { onClose } = React.useContext(DropdownMenuContext);
  const checked = radio.value === value;
  return (
    <MenuItem
      role="menuitemradio"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => {
        radio.onValueChange?.(value);
        onClose();
      }}
    >
      <Box sx={{ width: 24, display: 'inline-flex' }}>
        {checked ? <CheckIcon fontSize="small" /> : null}
      </Box>
      {children}
    </MenuItem>
  );
};

export const DropdownMenuSub = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const DropdownMenuSubTrigger = DropdownMenuItem;
export const DropdownMenuSubContent = DropdownMenuContent;

export const DropdownMenuShortcut = ({ children }: { children: React.ReactNode }) => (
  <Box component="span" sx={{ ml: 'auto', opacity: 0.6, fontSize: '0.75rem' }}>
    {children}
  </Box>
);
