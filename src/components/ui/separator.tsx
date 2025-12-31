/**
 * Separator Component
 * Migrated from Chakra UI to MUI
 */

import MuiDivider from "@mui/material/Divider";
import * as React from "react";

export interface SeparatorProps {
  orientation?: "horizontal" | "vertical";
  className?: string;
  decorative?: boolean;
}

export const Separator = React.forwardRef<HTMLHRElement, SeparatorProps>(
  ({ orientation = "horizontal", className, ...props }, ref) => (
    <MuiDivider
      ref={ref}
      orientation={orientation}
      className={className}
      {...props}
    />
  )
);

Separator.displayName = "Separator";
