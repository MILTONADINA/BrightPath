/**
 * Dropdown Menu Component
 * Migrated from Radix UI to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  MenuGroup as ChakraMenuGroup,
} from "@chakra-ui/react";
import * as React from "react";

export const DropdownMenu = ({ children }: { children: React.ReactNode }) => <Menu>{children}</Menu>;
export const DropdownMenuTrigger = MenuButton;
export const DropdownMenuContent = MenuList;
export const DropdownMenuItem = MenuItem;
export const DropdownMenuSeparator = MenuDivider;
export const DropdownMenuLabel = ({ children }: { children: React.ReactNode }) => <div style={{ padding: "8px 12px", fontWeight: "bold" }}>{children}</div>;
export const DropdownMenuGroup = ChakraMenuGroup;
export const DropdownMenuSub = ({ children }: { children: React.ReactNode }) => <>{children}</>;
export const DropdownMenuSubTrigger = MenuItem;
export const DropdownMenuSubContent = MenuList;
export const DropdownMenuCheckboxItem = MenuItem;
export const DropdownMenuRadioItem = MenuItem;
export const DropdownMenuRadioGroup = ChakraMenuGroup;
export const DropdownMenuShortcut = ({ children }: { children: React.ReactNode }) => <span style={{ marginLeft: "auto", opacity: 0.6 }}>{children}</span>;
