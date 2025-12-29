/**
 * Navigation Menu Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Box } from "@chakra-ui/react";
import * as React from "react";

interface NavigationMenuProps {
  children?: React.ReactNode;
}

interface NavigationMenuLinkProps {
  href?: string;
  children?: React.ReactNode;
}

// Simple implementation - can be enhanced later
export const NavigationMenu = ({ children }: NavigationMenuProps) => <Box as="nav">{children}</Box>;
export const NavigationMenuList = ({ children }: NavigationMenuProps) => <ul>{children}</ul>;
export const NavigationMenuItem = ({ children }: NavigationMenuProps) => <li>{children}</li>;
export const NavigationMenuTrigger = ({ children }: NavigationMenuProps) => <button>{children}</button>;
export const NavigationMenuContent = ({ children }: NavigationMenuProps) => <div>{children}</div>;
export const NavigationMenuLink = ({ href, children }: NavigationMenuLinkProps) => <a href={href}>{children}</a>;
export const NavigationMenuIndicator = () => null;
export const NavigationMenuViewport = ({ children }: NavigationMenuProps) => <>{children}</>;
// eslint-disable-next-line react-refresh/only-export-components
export const navigationMenuTriggerStyle = () => "";
