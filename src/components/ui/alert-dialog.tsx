/**
 * Alert Dialog Component
 * Migrated from Radix UI to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  AlertDialog as ChakraAlertDialog,
  AlertDialogBody,
  AlertDialogCloseButton,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
} from "@chakra-ui/react";
import * as React from "react";

interface AlertDialogProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const AlertDialog = ({
  children,
  open,
  onOpenChange,
  ...props
}: AlertDialogProps) => {
  const cancelRef = React.useRef<HTMLButtonElement>(null);

  return (
    <ChakraAlertDialog
      isOpen={!!open}
      leastDestructiveRef={cancelRef}
      onClose={() => onOpenChange?.(false)}
      {...props}
    >
      <AlertDialogOverlay />
      {children}
    </ChakraAlertDialog>
  );
};

export const AlertDialogTrigger = ({ children, ...props }: { children: React.ReactNode; onClick?: () => void }) => <div {...props}>{children}</div>;
export { AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogBody, AlertDialogCloseButton as AlertDialogClose };
export const AlertDialogTitle = AlertDialogHeader;
export const AlertDialogDescription = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
export const AlertDialogAction = ({ children, onClick, className }: { children: React.ReactNode; onClick?: () => void; className?: string }) => (
  <button onClick={onClick} className={className}>{children}</button>
);
export const AlertDialogCancel = ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
  <button onClick={onClick}>{children}</button>
);
