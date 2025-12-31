/**
 * Bottom Navigation Bar for Mobile
 * Matches specification: Mobile-first design with bottom nav for <768px
 * Shows 5 primary actions: Home, Students, Grades, Reports, Settings
 */

import { useNavigate, useLocation } from "react-router-dom";
import BarChartIcon from "@mui/icons-material/BarChart";
import DescriptionIcon from "@mui/icons-material/Description";
import HomeIcon from "@mui/icons-material/Home";
import PeopleIcon from "@mui/icons-material/People";
import SettingsIcon from "@mui/icons-material/Settings";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  path: string;
  roles?: string[];
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    id: "home",
    label: "Home",
    icon: HomeIcon,
    path: "/dashboard",
  },
  {
    id: "students",
    label: "Students",
    icon: PeopleIcon,
    path: "/students",
    roles: ["admin", "principal", "teacher"],
  },
  {
    id: "grades",
    label: "Grades",
    icon: DescriptionIcon,
    path: "/grades",
    roles: ["admin", "principal", "teacher", "exam_officer", "hod"],
  },
  {
    id: "reports",
    label: "Reports",
    icon: BarChartIcon,
    path: "/reports",
    roles: ["admin", "principal"],
  },
  {
    id: "settings",
    label: "Settings",
    icon: SettingsIcon,
    path: "/settings",
  },
];

export function BottomNavigation() {
  const navigate = useNavigate();
  const location = useLocation();
  const { roles } = useAuth();

  // Filter nav items based on user roles
  const visibleItems = PRIMARY_NAV_ITEMS.filter((item) => {
    if (!item.roles) return true;
    if (!roles || roles.length === 0) return false;
    return item.roles.some((requiredRole) =>
      roles.some((userRole) => userRole.role === requiredRole)
    );
  });

  const isActive = (path: string) => {
    return (
      location.pathname === path || location.pathname.startsWith(`${path}/`)
    );
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:hidden">
      <div className="grid h-16 grid-cols-5">
        {visibleItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <button
              key={item.id}
              onClick={() => {
                try {
                  navigate(item.path);
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[BottomNavigation] Navigation error:",
                        error
                      );
                    })
                    .catch(() =>
                      console.error(
                        "[BottomNavigation] Logger import failed, error:",
                        error
                      )
                    );
                }
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-1 transition-colors",
                "touch-manipulation min-h-[64px] min-w-[64px]",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
              aria-label={item.label}
            >
              <Icon className="h-5 w-5" />
              <span className="text-xs font-medium">{item.label}</span>
              {active && (
                <div className="absolute bottom-0 left-1/2 h-1 w-8 -translate-x-1/2 rounded-t-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
