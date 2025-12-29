/**
 * Menubar Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { MenuRoot, MenuTrigger, MenuContent, MenuItem } from "@chakra-ui/react";
import * as React from "react";

interface MenubarBaseProps {
  children?: React.ReactNode;
}

export const Menubar = ({ children }: MenubarBaseProps) => <div style={{ display: "flex" }}>{children}</div>;
export const MenubarMenu = MenuRoot;
export const MenubarTrigger = MenuTrigger;
export const MenubarContent = MenuContent;
export const MenubarItem = MenuItem;
export const MenubarSeparator = () => <hr />;
export const MenubarLabel = ({ children }: MenubarBaseProps) => <div>{children}</div>;
export const MenubarSub = ({ children }: MenubarBaseProps) => <>{children}</>;
export const MenubarSubTrigger = MenuItem;
export const MenubarSubContent = MenuContent;
export const MenubarCheckboxItem = MenuItem;
export const MenubarRadioGroup = ({ children }: MenubarBaseProps) => <>{children}</>;
export const MenubarRadioItem = MenuItem;
export const MenubarShortcut = ({ children }: MenubarBaseProps) => <span>{children}</span>;
