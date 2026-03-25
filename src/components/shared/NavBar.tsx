/**
 * NavBar Component
 * Standardized glassmorphism header component
 */

import { ReactNode } from "react";
import Box from "@mui/material/Box";

interface NavBarProps {
  children: ReactNode;
  className?: string;
  scrolled?: boolean;
}

export function NavBar({ children, className, scrolled = false }: NavBarProps) {
  return (
    <Box
      component="nav"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'rgba(var(--background), 0.8)',
        backdropFilter: 'blur(4px)',
        transition: 'box-shadow 300ms',
        ...(scrolled && { boxShadow: 2 }),
      }}
      className={className}
    >
      {children}
    </Box>
  );
}

// Export as namespace for future extensions
export const NavBarGlass = NavBar;
