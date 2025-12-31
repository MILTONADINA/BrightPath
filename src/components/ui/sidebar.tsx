/**
 * Sidebar Component
 * Migrated from Chakra UI to MUI
 */

import Box from "@mui/material/Box";
import MuiDrawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListSubheader from "@mui/material/ListSubheader";
import IconButton from "@mui/material/IconButton";
import * as React from "react";
import { cn } from "@/lib/utils";

interface SidebarContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

const SidebarContext = React.createContext<SidebarContextType>({
  open: true,
  setOpen: () => {},
  toggleSidebar: () => {},
});

interface SidebarBaseProps {
  children?: React.ReactNode;
  className?: string;
}

interface SidebarButtonProps extends SidebarBaseProps {
  onClick?: () => void;
  isActive?: boolean;
  tooltip?: string;
}

export const SidebarProvider = ({ children, defaultOpen = true }: SidebarBaseProps & { defaultOpen?: boolean }) => {
  const [open, setOpen] = React.useState(defaultOpen);
  const toggleSidebar = () => setOpen(prev => !prev);

  return (
    <SidebarContext.Provider value={{ open, setOpen, toggleSidebar }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const Sidebar = ({ children, className, ...props }: SidebarBaseProps) => (
  <Box component="aside" className={cn("sidebar", className)} {...props}>
    {children}
  </Box>
);

export const SidebarTrigger = ({ children, className }: SidebarBaseProps) => {
  const { toggleSidebar } = React.useContext(SidebarContext);
  return (
    <IconButton onClick={toggleSidebar} className={className}>
      {children}
    </IconButton>
  );
};

export const SidebarHeader = ({ children, className }: SidebarBaseProps) => (
  <Box className={className} p={2}>{children}</Box>
);

export const SidebarContent = ({ children, className }: SidebarBaseProps) => (
  <Box className={className} flex={1} overflow="auto">{children}</Box>
);

export const SidebarFooter = ({ children, className }: SidebarBaseProps) => (
  <Box className={className} p={2}>{children}</Box>
);

export const SidebarGroup = ({ children, className }: SidebarBaseProps) => (
  <Box className={className} mb={2}>{children}</Box>
);

export const SidebarGroupLabel = ({ children, className }: SidebarBaseProps) => (
  <ListSubheader className={className}>{children}</ListSubheader>
);

export const SidebarGroupContent = ({ children, className }: SidebarBaseProps) => (
  <List className={className} dense>{children}</List>
);

export const SidebarMenu = ({ children, className }: SidebarBaseProps) => (
  <List className={className} dense>{children}</List>
);

export const SidebarMenuItem = ({ children, className }: SidebarBaseProps) => (
  <ListItem disablePadding className={className}>{children}</ListItem>
);

export const SidebarMenuButton = ({ children, onClick, isActive, className, ...props }: SidebarButtonProps) => (
  <ListItemButton onClick={onClick} selected={isActive} className={className} {...props}>
    {children}
  </ListItemButton>
);

export const SidebarMenuSub = ({ children, className }: SidebarBaseProps) => (
  <List className={className} dense sx={{ pl: 2 }}>{children}</List>
);

export const SidebarMenuSubItem = SidebarMenuItem;
export const SidebarMenuSubButton = SidebarMenuButton;

// eslint-disable-next-line react-refresh/only-export-components
export const useSidebar = () => React.useContext(SidebarContext);
