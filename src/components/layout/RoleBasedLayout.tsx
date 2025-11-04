/**
 * Role-Based Layout
 * Main application layout with sidebar and header
 * Only renders navigation items the user can access
 */

import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { Outlet } from "react-router-dom";
import { PWAInstallPrompt } from "@/components/pwa/PWAInstallPrompt";
import { BottomNav } from "@/components/mobile/BottomNav";
import { SkipToContent } from "@/components/accessibility/SkipToContent";

export function RoleBasedLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <SkipToContent />
      <AppSidebar />

      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <AppHeader />

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto bg-background p-4 sm:p-4 md:p-5 lg:p-6">
          <div className="mx-auto max-w-7xl w-full">
            <Outlet />
          </div>
        </main>
      </div>

      {/* PWA & Mobile Features */}
      <PWAInstallPrompt />
      <BottomNav />
    </div>
  );
}
