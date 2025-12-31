/**
 * Scroll Area Component
 * Migrated from Chakra UI to MUI
 */

import Box from "@mui/material/Box";
import * as React from "react";

interface ScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  className?: string;
}

export const ScrollArea = React.forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ children, className, ...props }, ref) => {
    return (
      <Box
        ref={ref}
        sx={{ overflow: "auto" }}
        className={className}
        {...props}
      >
        {children}
      </Box>
    );
  }
);

ScrollArea.displayName = "ScrollArea";

export const ScrollBar = () => null; // Native scrollbar
