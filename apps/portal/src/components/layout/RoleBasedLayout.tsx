/**
 * Role-Based Layout
 * Main application layout with sidebar and header
 * Only renders navigation items the user can access
 */

import Box from "@mui/material/Box";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { Outlet } from "react-router-dom";
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt";
import { BottomNav } from "@/components/mobile/BottomNav";
import { SkipToContent } from "@/components/accessibility/SkipToContent";
import { HelpReportFAB } from "@/components/common/HelpReportFAB";
import { TenantRestrictedBanner } from "@/components/tenancy-lifecycle/TenantRestrictedBanner";
import { SchoolStandingBanner } from "@/components/onboarding/SchoolStandingBanner";

export function RoleBasedLayout() {
  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <SkipToContent />
      <AppSidebar />

      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minWidth: 0 }}>
        <AppHeader />

        <Box component="main" id="main-content" tabIndex={-1} sx={{ flex: 1, overflowY: 'auto', bgcolor: 'background.default', p: { xs: 2, sm: 2, md: 2.5, lg: 3 } }}>
          <Box sx={{ mx: 'auto', maxWidth: '80rem', width: '100%' }}>
            {/* Feature 36 FR-023: the single restricted-tenant banner, mounted once. */}
            <TenantRestrictedBanner />
            {/* P8-63 (PROVISIONAL): practice sign-up only, so non-release builds only. */}
            {import.meta.env.DEV && <SchoolStandingBanner />}
            <Outlet />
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
