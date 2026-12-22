import type { SvgIconProps } from "@mui/material/SvgIcon";
import { useLocation, useNavigate } from "react-router-dom";
import BarChartIcon from "@mui/icons-material/BarChart";
import DescriptionIcon from "@mui/icons-material/Description";
import HomeIcon from "@mui/icons-material/Home";
import PeopleIcon from "@mui/icons-material/People";
import SettingsIcon from "@mui/icons-material/Settings";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { declaredEntryInRelease, navigationAudience } from "@/components/navigation/capability-projection/teacherEntries";
import { Box } from "@mui/material";

interface NavItem {
  icon: React.ComponentType<SvgIconProps>;
  label: string;
  path: string;
  roles?: string[];
}

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasAnyRole, roles } = useAuth();
  const { canAccessRoute } = useCapabilities();

  const navItems: NavItem[] = [
    {
      icon: HomeIcon,
      label: "Home",
      path: "/dashboard",
    },
    {
      icon: PeopleIcon,
      label: "Students",
      path: "/students",
      roles: ['admin', 'teacher', 'principal'],
    },
    {
      icon: DescriptionIcon,
      label: "Grades",
      path: "/grades/manager",
      roles: ['teacher', 'student', 'parent'],
    },
    {
      icon: BarChartIcon,
      label: "Reports",
      path: "/analytics",
      roles: ['admin', 'principal', 'finance'],
    },
    {
      icon: SettingsIcon,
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
    return canAccessRoute(item.path)
      && declaredEntryInRelease(item.path, { audience: navigationAudience(roles) });
  });

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  // Only show on mobile
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    return null;
  }

  return (
    <Box
      component="nav"
      sx={{ display: { md: 'none' }, position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50, bgcolor: 'background.default', borderTop: 1, borderColor: 'divider' }}
      role="navigation"
      aria-label="Mobile bottom navigation"
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', height: 64 }}>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <Box
              component="button"
              key={item.path}
              onClick={() => { void navigate(item.path); /* navigate result is handled by the router */ }}
              sx={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: 0.5, flex: 1, height: '100%', transition: 'color 150ms', touchAction: 'manipulation',
                color: active ? 'primary.main' : 'text.secondary',
                '&:hover': { color: 'text.primary' },
                bgcolor: 'transparent', border: 'none', cursor: 'pointer',
              }}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
            >
              <Icon sx={{ height: 20, width: 20, transform: active ? 'scale(1.1)' : undefined }} aria-hidden="true" />
              <Box component="span" sx={{ fontSize: '0.75rem', fontWeight: 500 }}>{item.label}</Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

// Add padding to main content to account for bottom nav
export function MobileNavSpacer() {
  return <Box sx={{ display: { md: 'none' }, height: 80 }} aria-hidden="true" />;
}
