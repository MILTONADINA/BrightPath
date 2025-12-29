/**
 * Hover Card Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { PopoverRoot, PopoverTrigger, PopoverContent } from "@chakra-ui/react";
import * as React from "react";

interface HoverCardBaseProps {
  children?: React.ReactNode;
}

export const HoverCard = PopoverRoot;
export const HoverCardTrigger = ({ children }: HoverCardBaseProps) => (
  <PopoverTrigger asChild>{children}</PopoverTrigger>
);
export const HoverCardContent = PopoverContent;
