/**
 * Navigation Menu Component
 * Migrated from Chakra UI to MUI
 */

import Box from "@mui/material/Box";
import MuiLink from "@mui/material/Link";
import * as React from "react";

interface NavigationMenuProps {
  children?: React.ReactNode;
  className?: string;
}

interface NavigationMenuLinkProps {
  href?: string;
  children?: React.ReactNode;
  className?: string;
  asChild?: boolean;
}

export const NavigationMenu = ({ children, className }: NavigationMenuProps) => (
  <Box component="nav" className={className}>
    {children}
  </Box>
);

export const NavigationMenuList = ({ children, className }: NavigationMenuProps) => (
  <Box component="ul" display="flex" gap={2} listStyle="none" m={0} p={0} className={className}>
    {children}
  </Box>
);

export const NavigationMenuItem = ({ children, className }: NavigationMenuProps) => (
  <Box component="li" className={className}>
    {children}
  </Box>
);

export const NavigationMenuTrigger = ({ children, className }: NavigationMenuProps) => (
  <Box component="button" className={className}>
    {children}
  </Box>
);

export const NavigationMenuContent = ({ children, className }: NavigationMenuProps) => (
  <Box className={className}>
    {children}
  </Box>
);

export const NavigationMenuLink = ({ href, children, className, asChild }: NavigationMenuLinkProps) => {
  if (asChild && React.isValidElement(children)) {
    return children;
  }
  return (
    <MuiLink href={href} underline="hover" className={className}>
      {children}
    </MuiLink>
  );
};

export const NavigationMenuIndicator = () => null;

export const NavigationMenuViewport = ({ children }: NavigationMenuProps) => <>{children}</>;

// eslint-disable-next-line react-refresh/only-export-components
export const navigationMenuTriggerStyle = () => "";
