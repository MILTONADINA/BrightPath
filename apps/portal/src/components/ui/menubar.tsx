/**
 * Menubar Component
 * Migrated from Chakra UI to MUI
 */

import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Box from "@mui/material/Box";
import * as React from "react";

interface MenubarBaseProps {
  children?: React.ReactNode;
  className?: string;
}

interface MenubarMenuContextType {
  anchorEl: HTMLElement | null;
  setAnchorEl: (el: HTMLElement | null) => void;
}

const MenubarMenuContext = React.createContext<MenubarMenuContextType>({
  anchorEl: null,
  setAnchorEl: () => {},
});

export const Menubar = ({ children, className }: MenubarBaseProps) => (
  <Box display="flex" gap={1} className={className}>
    {children}
  </Box>
);

export const MenubarMenu = ({ children }: MenubarBaseProps) => {
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);
  return (
    <MenubarMenuContext.Provider value={{ anchorEl, setAnchorEl }}>
      {children}
    </MenubarMenuContext.Provider>
  );
};

export const MenubarTrigger = ({ children, className }: MenubarBaseProps) => {
  const { setAnchorEl } = React.useContext(MenubarMenuContext);
  return (
    <Button
      onClick={(e) => setAnchorEl(e.currentTarget)}
      size="small"
      className={className}
    >
      {children}
    </Button>
  );
};

export const MenubarContent = ({ children, className }: MenubarBaseProps) => {
  const { anchorEl, setAnchorEl } = React.useContext(MenubarMenuContext);
  return (
    <Menu
      anchorEl={anchorEl}
      open={Boolean(anchorEl)}
      onClose={() => setAnchorEl(null)}
      className={className}
    >
      {children}
    </Menu>
  );
};

export const MenubarItem = ({ children, onClick, className }: MenubarBaseProps & { onClick?: () => void }) => {
  const { setAnchorEl } = React.useContext(MenubarMenuContext);
  return (
    <MenuItem
      onClick={() => {
        onClick?.();
        setAnchorEl(null);
      }}
      className={className}
    >
      {children}
    </MenuItem>
  );
};

export const MenubarSeparator = () => <Divider />;
export const MenubarLabel = ({ children, className }: MenubarBaseProps) => (
  <Box px={2} py={0.5} fontWeight="bold" fontSize="0.75rem" color="text.secondary" className={className}>
    {children}
  </Box>
);

export const MenubarSub = ({ children }: MenubarBaseProps) => <>{children}</>;
export const MenubarSubTrigger = MenubarItem;
export const MenubarSubContent = MenubarContent;
export const MenubarCheckboxItem = MenubarItem;
export const MenubarRadioGroup = ({ children }: MenubarBaseProps) => <>{children}</>;
export const MenubarRadioItem = MenubarItem;
export const MenubarShortcut = ({ children }: MenubarBaseProps) => (
  <Box component="span" sx={{ ml: 'auto', opacity: 0.6, fontSize: '0.75rem' }}>{children}</Box>
);
