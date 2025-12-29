/**
 * Context Menu Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { MenuRoot, MenuTrigger, MenuContent, MenuItem } from "@chakra-ui/react";
import * as React from "react";

interface ContextMenuBaseProps {
  children?: React.ReactNode;
}

export const ContextMenu = ({ children }: ContextMenuBaseProps) => <MenuRoot>{children}</MenuRoot>;
export const ContextMenuTrigger = ({ children }: ContextMenuBaseProps) => (
  <MenuTrigger asChild onContextMenu={(e: React.MouseEvent) => e.preventDefault()}>
    {children}
  </MenuTrigger>
);
export const ContextMenuContent = MenuContent;
export const ContextMenuItem = MenuItem;
export const ContextMenuSub = ({ children }: ContextMenuBaseProps) => <>{children}</>;
export const ContextMenuSubTrigger = MenuItem;
export const ContextMenuSubContent = MenuContent;
export const ContextMenuSeparator = () => <hr />;
export const ContextMenuLabel = ({ children }: ContextMenuBaseProps) => <div>{children}</div>;
export const ContextMenuCheckboxItem = MenuItem;
export const ContextMenuRadioGroup = ({ children }: ContextMenuBaseProps) => <>{children}</>;
export const ContextMenuRadioItem = MenuItem;
export const ContextMenuShortcut = ({ children }: ContextMenuBaseProps) => <span>{children}</span>;
