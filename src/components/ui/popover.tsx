/**
 * Popover Component
 * Migrated to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  Popover as ChakraPopover,
  PopoverTrigger,
  PopoverContent,
  PopoverBody,
  PopoverHeader,
  PopoverFooter,
  PopoverArrow,
  PopoverCloseButton,
} from "@chakra-ui/react";
import * as React from "react";

export interface PopoverProps {
  isOpen?: boolean;
  onClose?: () => void;
  children: React.ReactNode;
}

export const Popover: React.FC<PopoverProps> = ({ children, isOpen, onClose, ...props }) => {
  return <ChakraPopover isOpen={isOpen} onClose={onClose} {...props}>{children}</ChakraPopover>;
};

export { PopoverTrigger, PopoverContent, PopoverBody, PopoverHeader, PopoverFooter, PopoverArrow, PopoverCloseButton };

// Aliases
export const PopoverClose = PopoverCloseButton;
export const PopoverCloseTrigger = PopoverCloseButton;
