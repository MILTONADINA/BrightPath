/**
 * Sheet Component (Drawer)
 * Migrated from Radix UI to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
} from "@chakra-ui/react";
import * as React from "react";

interface SheetProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const Sheet = ({
  children,
  open,
  onOpenChange,
  ...props
}: SheetProps) => {
  return (
    <Drawer isOpen={!!open} onClose={() => onOpenChange?.(false)} {...props}>
      <DrawerOverlay />
      {children}
    </Drawer>
  );
};

export const SheetContent = DrawerContent;
export const SheetHeader = DrawerHeader;
export const SheetFooter = DrawerFooter;
export const SheetTitle = DrawerHeader;
export const SheetDescription = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
export const SheetClose = DrawerCloseButton;
export const SheetBody = DrawerBody;
export const SheetTrigger = ({ children, ...props }: { children: React.ReactNode; onClick?: () => void }) => <div {...props}>{children}</div>;

