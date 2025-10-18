/**
 * Role-Based Layout
 * Main application layout with sidebar and header
 * Only renders navigation items the user can access
 */

import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { Outlet } from "react-router-dom";

export function RoleBasedLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <AppSidebar />
      
      <div className="flex flex-col flex-1 overflow-hidden">
        <AppHeader />
        
        <main className="flex-1 overflow-y-auto bg-background p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
