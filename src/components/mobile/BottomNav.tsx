import { Home, Users, Calendar, DollarSign, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { icon: Home, label: "Home", path: "/dashboard" },
    { icon: Users, label: "Students", path: "/students" },
    { icon: Calendar, label: "Calendar", path: "/calendar" },
    { icon: DollarSign, label: "Finance", path: "/finance" },
    { icon: Settings, label: "Settings", path: "/settings" },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-t z-50 safe-area-pb">
      <div className="flex justify-around items-center h-18 sm:h-16 px-2.5 sm:px-2">
        {navItems.map(({ icon: Icon, label, path }) => (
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
              "flex flex-col items-center gap-1.5 sm:gap-1 h-auto py-2.5 sm:py-2 px-3.5 sm:px-3 min-h-[56px] sm:min-h-[44px] min-w-[56px] sm:min-w-[44px] touch-manipulation",
              isActive(path) && "text-primary bg-primary/10"
            )}
          >
            <Icon className={cn("h-6 w-6 sm:h-5 sm:w-5", isActive(path) && "text-primary")} />
            <span className="text-[11px] sm:text-[10px] font-medium">{label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
