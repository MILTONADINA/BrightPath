import { ReactNode } from "react";
import Box from "@mui/material/Box";

interface ResponsiveContainerProps {
  children: ReactNode;
  className?: string;
}

export function ResponsiveContainer({ children, className }: ResponsiveContainerProps) {
  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: '80rem',
        mx: 'auto',
        px: { xs: 2.5, sm: 3, lg: 4 },
        pb: { xs: 12, md: 0 }, // Extra padding on mobile for bottom nav
      }}
      className={className}
    >
      {children}
    </Box>
  );
}
