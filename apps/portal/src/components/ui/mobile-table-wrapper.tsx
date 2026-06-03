/**
 * Mobile Table Wrapper
 * Ensures all tables have horizontal scroll on mobile devices
 */

import * as React from "react";
import { Box, Typography } from "@mui/material";

interface MobileTableWrapperProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Optional caption for screen readers */
  caption?: string;
}

export function MobileTableWrapper({ children, className, caption, ...props }: MobileTableWrapperProps) {
  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
      {caption && (
        <Typography
          sx={{
            position: "absolute",
            width: 1,
            height: 1,
            p: 0,
            m: -1,
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            borderWidth: 0,
          }}
        >
          {caption}
        </Typography>
      )}
      <Box className={className} sx={{ overflowX: "auto" }} {...props}>
        {children}
      </Box>
    </Box>
  );
}
