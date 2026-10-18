/**
 * Role-Based Layout
 * Main application layout with sidebar and header
 * Only renders navigation items the user can access
 */

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { Outlet } from "react-router-dom";
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt";
import { BottomNav } from "@/components/mobile/BottomNav";
import { SkipToContent } from "@/components/accessibility/SkipToContent";
import { HelpReportFAB } from "@/components/common/HelpReportFAB";

/**
 * `children` lets a guard render a state (for example "not available in this
 * release", INV-AUTHZ-034) inside the same shell; routes still use the Outlet.
 */
export function RoleBasedLayout({ children }: { children?: ReactNode } = {}) {
  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <SkipToContent />
      <AppSidebar />

      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0 }}>
        <AppHeader />

        <Box component="main" id="main-content" tabIndex={-1} sx={{ flex: 1, overflowY: 'auto', bgcolor: 'background.default', p: { xs: 2, sm: 2, md: 2.5, lg: 3 } }}>
          <Box sx={{ mx: 'auto', maxWidth: '80rem', width: '100%' }}>
            {children ?? <Outlet />}
          </Box>
        </Box>
      </Box>

      {/* PWA & Mobile Features */}
      <PWAInstallPrompt />
      <BottomNav />
      <HelpReportFAB />
    </Box>
  );
}
