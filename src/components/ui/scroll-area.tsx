/**
 * Scroll Area Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Box } from "@chakra-ui/react";
import * as React from "react";

interface ScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  className?: string;
}

export const ScrollArea = React.forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <Box ref={ref} overflow="auto" className={className} {...props}>
        {children}
      </Box>
    );
  }
);

ScrollArea.displayName = "ScrollArea";

export const ScrollBar = () => null; // Native scrollbar
