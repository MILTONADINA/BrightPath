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
import { School, Menu, X } from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export function AppSidebar() {
  const location = useLocation();
  const { navigationItems, primaryRole } = useRoleNavigation();
  const [open, setOpen] = useState(false);

  const NavContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo/Header */}
      <div className="flex items-center gap-3 sm:gap-3 px-5 sm:px-6 py-4 sm:py-4 border-b">
        <School className="h-7 w-7 sm:h-6 sm:w-6 text-primary shrink-0" />
        <span className="font-semibold text-lg sm:text-lg">SchoolHub</span>
      </div>

      {/* Role Badge */}
      {primaryRole && (
        <div className="px-5 sm:px-6 py-3 sm:py-2 border-b">
          <div className="text-sm sm:text-xs uppercase tracking-wide text-muted-foreground font-medium">
            {primaryRole.replace(/_/g, ' ')}
          </div>
        </div>
      )}

      {/* Navigation Items */}
      <ScrollArea className="flex-1 px-3 sm:px-3 py-4 sm:py-4">
        <nav className="space-y-1.5 sm:space-y-1">
          {navigationItems.map((item) => {
            const isActive = location.pathname === item.href || 
                           location.pathname.startsWith(item.href + '/');
            
            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 sm:gap-3 px-4 sm:px-3 py-3.5 sm:py-2.5 rounded-lg text-base sm:text-base font-medium transition-colors min-h-[48px] sm:min-h-[44px] touch-manipulation",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <item.icon className="h-6 w-6 sm:h-4 sm:w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.badge && (
                  <span className="ml-auto bg-primary/10 text-primary text-xs px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-full shrink-0 font-semibold">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Empty State */}
        {navigationItems.length === 0 && (
          <div className="px-4 sm:px-3 py-10 sm:py-8 text-center text-base sm:text-sm text-muted-foreground">
            No navigation items available.
          </div>
        )}
      </ScrollArea>
    </div>
  );

  return (
    <>
      {/* Mobile Menu Button */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild className="lg:hidden fixed top-4 sm:top-4 left-4 sm:left-4 z-50">
          <Button variant="outline" size="icon" className="h-11 w-11 sm:h-11 sm:w-11 min-h-[44px] sm:min-h-[44px] min-w-[44px] sm:min-w-[44px] touch-manipulation shadow-lg">
            {open ? <X className="h-6 w-6 sm:h-5 sm:w-5" /> : <Menu className="h-6 w-6 sm:h-5 sm:w-5" />}
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-[300px] sm:w-[320px] max-w-[85vw]">
          <NavContent />
        </SheetContent>
      </Sheet>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 xl:w-72 border-r bg-card">
        <NavContent />
      </aside>
    </>
  );
}
