/**
 * ActionBar Component
 * Sticky action bar for forms and tables (mobile-optimized)
 */

import { ReactNode } from "react";
import Box from "@mui/material/Box";

interface ActionBarProps {
  children: ReactNode;
  className?: string;
  sticky?: boolean;
}

export function ActionBar({ children, className, sticky = true }: ActionBarProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: { xs: 1.5, sm: 2 },
        p: { xs: 2, sm: 2.5 },
        borderTop: { xs: 1, md: 0 },
        borderColor: 'divider',
        bgcolor: { xs: 'background.default', md: 'transparent' },
        backdropFilter: 'blur(4px)',
        ...(sticky && {
          position: { xs: 'sticky', md: 'relative' },
          bottom: 0,
          zIndex: 40,
        }),
        pb: { md: 0 },
      }}
      className={className}
    >
      {children}
    </Box>
  );
}

