import Box, { BoxProps } from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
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
  sx?: SxProps<Theme>;
}

// Native browser scrollbar — no custom rendering needed; sx is accepted for
// call-site parity but has no element to apply to.
const ScrollBar = React.forwardRef<HTMLDivElement, ScrollBarProps>(
  (_props, _ref) => null
);

ScrollBar.displayName = "ScrollBar";

export { ScrollArea, ScrollBar };
