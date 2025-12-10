/**
 * Server-Driven Application Sidebar
 * Renders navigation based ONLY on user capabilities
 * STRICT: No hardcoded items; everything from useRoleNavigation
 */

import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useRoleNavigation } from "@/hooks/useRoleNavigation";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { School, Menu, X, Shield } from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

export function AppSidebar() {
  const location = useLocation();
  const { navigationItems, primaryRole } = useRoleNavigation();
  const [open, setOpen] = useState(false);

  const isMobile = useIsMobile();

  // Debug logging for empty navigation
  if (navigationItems.length === 0) {
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.warn(
          "[AppSidebar] No navigation items available. User may not have roles assigned.",
          {
            primaryRole,
            pathname: location.pathname,
          }
        );
      })
      .catch(() => console.warn("[AppSidebar] Logger import failed"));
  }

  // Mobile: Full sidebar in sheet
  const MobileNavContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-6 py-4 border-b">
        <School className="h-6 w-6 text-primary shrink-0" />
        <span className="font-semibold text-lg">SchoolHub</span>
      </div>

      {primaryRole && (
        <div className="px-6 py-3 border-b">
          <div className="text-xs uppercase tracking-wide text-muted-foreground font-medium">
            {primaryRole.replace(/_/g, " ")}
          </div>
        </div>
      )}

      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {navigationItems.length === 0 ? (
            <div className="px-3 py-4 text-sm text-muted-foreground">
              <p className="mb-2">Navigation not available.</p>
              <p className="text-xs">
                Please contact your administrator to assign roles and
                permissions.
              </p>
            </div>
          ) : (
            navigationItems.map((item) => {
              const isActive =
                location.pathname === item.href ||
                location.pathname.startsWith(item.href + "/");

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full shrink-0 font-semibold">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })
          )}
        </nav>
      </ScrollArea>
    </div>
  );

  // Desktop: Icon-only sidebar with tooltips
  const DesktopNavContent = () => (
    <TooltipProvider delayDuration={0}>
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="flex items-center justify-center py-4 border-b">
          <School className="h-6 w-6 text-primary" />
        </div>

        {/* Navigation Items */}
        <ScrollArea className="flex-1 py-4">
          <nav className="flex flex-col items-center space-y-2 px-2">
            {navigationItems.length === 0 ? (
              <div className="px-2 py-4 text-center">
                <Shield className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">
                  Contact your administrator
                </p>
              </div>
            ) : (
              navigationItems.map((item) => {
                const isActive =
                  location.pathname === item.href ||
                  location.pathname.startsWith(item.href + "/");

                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>
                      <Link
                        to={item.href}
                        aria-label={item.label}
                        className={cn(
                          "relative flex items-center justify-center w-12 h-12 rounded-lg transition-all duration-200",
                          isActive
                            ? "bg-primary text-primary-foreground shadow-md"
                            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        )}
                      >
                        <item.icon className="h-5 w-5" aria-hidden="true" />
                        {item.badge && (
                          <span
                            className="absolute -top-1 -right-1 flex items-center justify-center h-5 w-5 text-[10px] font-bold bg-destructive text-destructive-foreground rounded-full"
                            aria-label={`${item.badge} notifications`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="font-medium">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                );
              })
            )}
          </nav>
        </ScrollArea>
      </div>
    </TooltipProvider>
  );

  return (
    <>
      {/* Mobile: Hamburger menu button */}
      {isMobile && (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="fixed top-4 left-4 z-50">
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 shadow-lg touch-manipulation"
              aria-label={open ? "Close sidebar" : "Open sidebar"}
            >
              {open ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-[280px] max-w-[85vw]">
            <MobileNavContent />
          </SheetContent>
        </Sheet>
      )}

      {/* Desktop: Icon-only sidebar */}
      {!isMobile && (
        <aside className="hidden lg:flex w-16 border-r bg-card">
          <DesktopNavContent />
        </aside>
      )}
    </>
  );
}
