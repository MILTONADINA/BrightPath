import { ReactNode } from "react";
import { Box, Typography } from "@mui/material";

interface ResponsiveTableProps {
  children: ReactNode;
  className?: string;
}

/**
 * Responsive table wrapper that:
 * - Allows horizontal scrolling on mobile
 * - Shows full table on tablet and desktop
 * - Adds touch-friendly scroll indicators
 */
export function ResponsiveTable({ children, className }: ResponsiveTableProps) {
  return (
    <Box className={className} sx={{ position: "relative", width: "100%" }}>
      {/* Scroll indicator shadows */}
      <Box sx={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <Box
          sx={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 16,
            zIndex: 10,
            display: { xs: "block", md: "none" },
            background: "linear-gradient(to right, var(--mui-palette-background-default, #fff), transparent)",
          }}
        />
        <Box
          sx={{
            position: "absolute",
            right: 0,
            top: 0,
            bottom: 0,
            width: 16,
            zIndex: 10,
            display: { xs: "block", md: "none" },
            background: "linear-gradient(to left, var(--mui-palette-background-default, #fff), transparent)",
          }}
        />
      </Box>

      {/* Scrollable container */}
      <Box sx={{ overflowX: "auto", mx: { xs: -1, sm: -2, md: 0 }, px: { md: 0 } }}>
        <Box sx={{ display: "inline-block", minWidth: "100%", verticalAlign: "middle" }}>
          {children}
        </Box>
      </Box>

      {/* Mobile scroll hint */}
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", mt: 0.5, display: { xs: "block", md: "none" }, textAlign: "center" }}
      >
        Scroll horizontally to see more
      </Typography>
    </Box>
  );
}
