import { LayoutDashboard, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useRoleNavigation } from "@/hooks/useRoleNavigation";

export function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { navigationItems, homeRoute } = useRoleNavigation();

  // Get top 5 navigation items (prioritize dashboard/home, then others)
  const topNavItems = navigationItems
    .slice(0, 4)
    .map(item => ({
      icon: item.icon,
      label: item.label,
      path: item.href,
    }));

  // Always include Settings and Home if available
  const allItems = [
    ...(homeRoute ? [{ icon: LayoutDashboard, label: "Home", path: homeRoute }] : []),
    ...topNavItems.filter(item => item.path !== homeRoute),
    { icon: Settings, label: "Settings", path: "/settings" },
  ].slice(0, 5); // Max 5 items for mobile

  const isActive = (path: string) =>
    location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-t z-50 safe-area-pb">
      <div className="flex justify-around items-center h-20 sm:h-16 px-3 sm:px-2">
        {allItems.length === 0 ? (
          <div className="text-xs text-muted-foreground text-center py-2">
            No navigation available
          </div>
        ) : (
          allItems.map(({ icon: Icon, label, path }) => (
            <Button
              key={path}
              variant="ghost"
              size="sm"
              onClick={() => {
                navigate(path);
                // Haptic feedback on supported devices
                if ('vibrate' in navigator) {
                  navigator.vibrate(10);
                }
              }}
              className={cn(
                "flex flex-col items-center gap-2 sm:gap-1 h-auto py-3 sm:py-2 px-4 sm:px-3 min-h-[64px] sm:min-h-[44px] min-w-[64px] sm:min-w-[44px] touch-manipulation",
                isActive(path) && "text-primary bg-primary/10"
              )}
              aria-label={label}
            >
              <Icon className={cn("h-7 w-7 sm:h-5 sm:w-5", isActive(path) && "text-primary")} />
              <span className="text-xs sm:text-[10px] font-medium">{label}</span>
            </Button>
          ))
        )}
      </div>
    </div>
  );
}
