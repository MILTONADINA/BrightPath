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

import { useAuth } from "@/contexts/AuthContext";
import { declaredEntryInRelease, navigationAudience } from "@/components/navigation/capability-projection/teacherEntries";
import { Box } from "@mui/material";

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
    path: "/grades/manager",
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
    if (!declaredEntryInRelease(item.path, { audience: navigationAudience(roles) })) return false;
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
    <Box component="nav" sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50, borderTop: 1, borderColor: 'divider', display: { md: 'none' }, bgcolor: 'background.paper', backdropFilter: 'blur(8px)' }}>
      <Box sx={{ display: 'grid', height: 64, gridTemplateColumns: 'repeat(5, 1fr)' }}>
        {visibleItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <Box
              component="button"
              key={item.id}
              onClick={() => {
                try {
                  void navigate(item.path); // navigate result is handled by the router
                } catch (error) {
                  import("@/lib/production-logger")
                    .then(({ prodConsole }) => {
                      prodConsole.error(
                        "[BottomNavigation] Navigation error:",
                        error
                      );
                    })
                    .catch(() => {});
                }
              }}
              sx={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5,
                transition: 'color 150ms', touchAction: 'manipulation', minHeight: 64, minWidth: 64,
                color: active ? 'primary.main' : 'text.secondary',
                '&:hover': { color: 'text.primary' },
                bgcolor: 'transparent', border: 'none', cursor: 'pointer', position: 'relative',
              }}
              aria-label={item.label}
            >
              <Icon sx={{ height: 20, width: 20 }} />
              <Box component="span" sx={{ fontSize: '0.75rem', fontWeight: 500 }}>{item.label}</Box>
              {active && (
                <Box sx={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', height: 4, width: 32, bgcolor: 'primary.main', borderRadius: '4px 4px 0 0' }} />
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
