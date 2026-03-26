/**
 * Mobile Form Grid
 * Responsive grid that stacks on mobile, side-by-side on desktop
 */

import * as React from "react";
import { Box } from "@mui/material";

interface MobileFormGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Number of columns on desktop (default: 2) */
  cols?: 1 | 2 | 3 | 4;
}

const gridTemplates: Record<number, object> = {
  1: { gridTemplateColumns: "1fr" },
  2: { gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } },
  3: { gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "1fr 1fr 1fr" } },
  4: { gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "1fr 1fr 1fr 1fr" } },
};

export function MobileFormGrid({ children, className, cols = 2, ...props }: MobileFormGridProps) {
  return (
    <Box
      className={className}
      sx={{
        display: "grid",
        gap: 2,
        ...gridTemplates[cols],
      }}
      {...props}
    >
      {children}
    </Box>
  );
}
