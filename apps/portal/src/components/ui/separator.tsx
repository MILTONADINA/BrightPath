import MuiDivider, { DividerProps } from "@mui/material/Divider";
import * as React from "react";

export interface SeparatorProps extends Omit<DividerProps, "orientation"> {
  orientation?: "horizontal" | "vertical";
  className?: string;
  /** Radix compat: decorative separators are aria-hidden */
  decorative?: boolean;
}

const Separator = React.forwardRef<HTMLHRElement, SeparatorProps>(
  ({ orientation = "horizontal", className, decorative, ...props }, ref) => (
    <MuiDivider
      ref={ref}
      orientation={orientation}
      className={className}
      aria-hidden={decorative ? true : undefined}
      {...props}
    />
  )
);

Separator.displayName = "Separator";

export { Separator };
