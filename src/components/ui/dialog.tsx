/**
 * Dialog Component
 * Migrated from Radix UI to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
} from "@chakra-ui/react";
import * as React from "react";

interface DialogProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const Dialog = ({
  children,
  open,
  onOpenChange,
  ...props
}: DialogProps) => {
  return (
    <Modal isOpen={!!open} onClose={() => onOpenChange?.(false)} {...props}>
      <ModalOverlay />
      {children}
    </Modal>
  );
};

export const DialogTrigger = ({ children, ...props }: { children: React.ReactNode; onClick?: () => void }) => <div {...props}>{children}</div>;
export { ModalContent as DialogContent, ModalHeader as DialogHeader, ModalFooter as DialogFooter, ModalBody as DialogBody, ModalCloseButton as DialogClose };
export const DialogTitle = ModalHeader;
export const DialogDescription = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
