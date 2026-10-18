/**
 * Sidebar Component
 * Migrated from Chakra UI to MUI
 */

import Box, { type BoxProps } from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import List, { type ListProps } from '@mui/material/List';
import ListItem, { type ListItemProps } from '@mui/material/ListItem';
import ListItemButton, {
  type ListItemButtonProps,
} from '@mui/material/ListItemButton';
import ListSubheader, {
  type ListSubheaderProps,
} from '@mui/material/ListSubheader';
import * as React from 'react';

interface SidebarContextType {
  open: boolean;
  state: 'expanded' | 'collapsed';
  setOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

const SidebarContext = React.createContext<SidebarContextType>({
  open: true,
  state: 'expanded',
  setOpen: () => {},
  toggleSidebar: () => {},
});

interface SidebarProps extends BoxProps {
  collapsible?: 'icon' | 'offcanvas' | 'none';
}

interface SidebarButtonProps extends ListItemButtonProps {
  asChild?: boolean;
  isActive?: boolean;
  tooltip?: string;
}

export const SidebarProvider = ({
  children,
  defaultOpen = true,
}: React.PropsWithChildren<{ defaultOpen?: boolean }>) => {
  const [open, setOpen] = React.useState(defaultOpen);
  const toggleSidebar = React.useCallback(() => setOpen((previous) => !previous), []);
  const value = React.useMemo<SidebarContextType>(
    () => ({
      open,
      state: open ? 'expanded' : 'collapsed',
      setOpen,
      toggleSidebar,
    }),
    [open, toggleSidebar]
  );

  return (
    <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
  );
};

export const Sidebar = ({ children, collapsible = 'offcanvas', ...props }: SidebarProps) => (
  <Box component="aside" data-collapsible={collapsible} {...props}>
    {children}
  </Box>
);

export const SidebarTrigger = ({ children, ...props }: React.ComponentProps<typeof IconButton>) => {
  const { toggleSidebar } = React.useContext(SidebarContext);
  return (
    <IconButton onClick={toggleSidebar} aria-label="Toggle sidebar" {...props}>
      {children}
    </IconButton>
  );
};

export const SidebarHeader = ({ children, ...props }: BoxProps) => (
  <Box p={2} {...props}>
    {children}
  </Box>
);

export const SidebarContent = ({ children, ...props }: BoxProps) => (
  <Box flex={1} overflow="auto" {...props}>
    {children}
  </Box>
);

export const SidebarFooter = ({ children, ...props }: BoxProps) => (
  <Box p={2} {...props}>
    {children}
  </Box>
);

export const SidebarGroup = ({ children, ...props }: BoxProps) => (
  <Box mb={2} {...props}>
    {children}
  </Box>
);

export const SidebarGroupLabel = ({ children, ...props }: ListSubheaderProps) => (
  <ListSubheader {...props}>{children}</ListSubheader>
);

export const SidebarGroupContent = ({ children, ...props }: ListProps) => (
  <List dense {...props}>
    {children}
  </List>
);

export const SidebarMenu = ({ children, ...props }: ListProps) => (
  <List dense {...props}>
    {children}
  </List>
);

export const SidebarMenuItem = ({ children, ...props }: ListItemProps) => (
  <ListItem disablePadding {...props}>
    {children}
  </ListItem>
);

export const SidebarMenuButton = ({
  children,
  asChild = false,
  isActive,
  tooltip,
  ...props
}: SidebarButtonProps) => {
  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      'aria-current'?: 'page';
      title?: string;
      sx?: BoxProps['sx'];
    }>;
    const childSx = child.props.sx;
    const buttonSx = props.sx;
    const mergedSx = [
      ...(Array.isArray(childSx) ? childSx : childSx ? [childSx] : []),
      ...(Array.isArray(buttonSx) ? buttonSx : buttonSx ? [buttonSx] : []),
    ] as BoxProps['sx'];
    return React.cloneElement(child, {
      'aria-current': isActive ? 'page' : undefined,
      title: tooltip,
      sx: mergedSx,
    });
  }

  return (
    <ListItemButton selected={isActive} title={tooltip} {...props}>
      {children}
    </ListItemButton>
  );
};

export const SidebarMenuSub = ({ children, sx, ...props }: ListProps) => (
  <List dense sx={[{ pl: 2 }, ...(Array.isArray(sx) ? sx : [sx])]} {...props}>
    {children}
  </List>
);

export const SidebarMenuSubItem = SidebarMenuItem;
export const SidebarMenuSubButton = SidebarMenuButton;

// eslint-disable-next-line react-refresh/only-export-components
export const useSidebar = () => React.useContext(SidebarContext);
