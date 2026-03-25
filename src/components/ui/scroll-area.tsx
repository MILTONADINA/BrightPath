import Box, { BoxProps } from "@mui/material/Box";
import * as React from "react";

export interface ScrollAreaProps extends Omit<BoxProps, "ref"> {
  children?: React.ReactNode;
  className?: string;
}

const ScrollArea = React.forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ children, className, sx, ...props }, ref) => {
    return (
      <Box
        ref={ref}
        className={className}
        sx={{ overflow: "auto", ...sx }}
        {...props}
      >
        {children}
      </Box>
    );
  }
);

ScrollArea.displayName = "ScrollArea";

export interface ScrollBarProps {
  orientation?: "horizontal" | "vertical";
  className?: string;
}

// Native browser scrollbar — no custom rendering needed
const ScrollBar = React.forwardRef<HTMLDivElement, ScrollBarProps>(
  (_props, _ref) => null
);

ScrollBar.displayName = "ScrollBar";

export { ScrollArea, ScrollBar };
