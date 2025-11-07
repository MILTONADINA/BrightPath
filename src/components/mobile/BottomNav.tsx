import { useLocation, useNavigate } from "react-router-dom";
import { Home, Users, FileText, Settings, BarChart } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { cn } from "@/lib/utils";

interface NavItem {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  path: string;
  roles?: string[];
}

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasAnyRole } = useAuth();
  const { canAccessRoute } = useCapabilities();

  const navItems: NavItem[] = [
    {
      icon: Home,
      label: "Home",
      path: "/dashboard",
    },
    {
      icon: Users,
      label: "Students",
      path: "/students",
      roles: ['admin', 'teacher', 'principal'],
    },
    {
      icon: FileText,
      label: "Grades",
      path: "/grades",
      roles: ['teacher', 'student', 'parent'],
    },
    {
      icon: BarChart,
      label: "Reports",
      path: "/analytics",
      roles: ['admin', 'principal', 'finance'],
    },
    {
      icon: Settings,
      label: "Settings",
      path: "/settings",
    },
  ];

  // Filter nav items based on user capabilities
  const visibleItems = navItems.filter(item => {
    // Check role if specified
    if (item.roles && !hasAnyRole(item.roles)) {
      return false;
    }

    // Check route access
    return canAccessRoute(item.path);
  });

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  // Only show on mobile
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    return null;
  }

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-background border-t safe-area-bottom"
      role="navigation"
      aria-label="Mobile bottom navigation"
    >
      <div className="flex items-center justify-around h-16">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors touch-manipulation",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
            >
              <Icon className={cn("h-5 w-5", active && "scale-110")} aria-hidden="true" />
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// Add padding to main content to account for bottom nav
export function MobileNavSpacer() {
  return <div className="md:hidden h-20" aria-hidden="true" />;
}
