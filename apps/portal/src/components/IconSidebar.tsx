import { useLocation, NavLink } from "react-router-dom";
import ApartmentIcon from "@mui/icons-material/Apartment";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import HomeIcon from "@mui/icons-material/Home";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import LocalLibraryIcon from "@mui/icons-material/LocalLibrary";
import LogoutIcon from "@mui/icons-material/Logout";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Box } from "@mui/material";

const getMenuItems = (): Array<{
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  isLogout?: boolean;
}> => {
  return [
    // Platform Admin
    { title: "Platform Dashboard", url: "/platform-admin/dashboard", icon: HomeIcon },
    { title: "Tenant Directory", url: "/platform-admin/tenants", icon: ApartmentIcon },

    // Owner

    // Admin
    { title: "Dashboard", url: "/dashboard", icon: HomeIcon },
    { title: "Users & Roles", url: "/user-management", icon: PeopleIcon },
    { title: "School Settings", url: "/settings", icon: ManageAccountsIcon },
    { title: "Academic Setup", url: "/academic-setup", icon: SchoolIcon },
    { title: "Students", url: "/students", icon: PeopleIcon },
    { title: "Staff", url: "/staff", icon: ManageAccountsIcon },

    // Principal
    { title: "Analytics", url: "/analytics", icon: BarChartIcon },
    { title: "Grade Release", url: "/grades/release", icon: MenuBookIcon },

    // Finance
    { title: "Fees", url: "/fees", icon: CreditCardIcon },
    { title: "Invoices", url: "/invoices", icon: MenuBookIcon },
    { title: "Payments", url: "/payments", icon: CreditCardIcon },

    // Teacher
    { title: "My Classes", url: "/my-classes", icon: PeopleIcon },
    { title: "Attendance", url: "/attendance", icon: HowToRegIcon },
    { title: "Grades", url: "/grades", icon: MenuBookIcon },
    { title: "Materials", url: "/materials", icon: LocalLibraryIcon },

    // Parent
    { title: "Parent Home", url: "/parent-dashboard", icon: HomeIcon },
    { title: "Child Grades", url: "/child/grades", icon: MenuBookIcon },
    { title: "Fees & Payment", url: "/fees", icon: CreditCardIcon },

    // Student
    { title: "My Grades", url: "/grades", icon: MenuBookIcon },
    { title: "My Attendance", url: "/attendance", icon: HowToRegIcon },
    { title: "My Schedule", url: "/calendar", icon: CalendarTodayIcon },
    { title: "Materials", url: "/courses/materials", icon: LocalLibraryIcon },

    // School Admin
    { title: "School Network", url: "/school-admin/institutions", icon: BusinessIcon },

    // Logout (all roles)
    { title: "Logout", url: "#", icon: LogoutIcon, isLogout: true },
  ];
};

interface IconSidebarProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
}

export function IconSidebar({ isExpanded }: IconSidebarProps) {
  const location = useLocation();
  const { signOut } = useAuth();
  const { canAccessRoute } = useCapabilities();

  const isActive = (url: string) => location.pathname === url;

  const menuItems = getMenuItems();

  // Strict filtering: only show items user can access via capabilities
  const visibleMenuItems = menuItems.filter((item) => {
    // Always show logout
    if (item.isLogout) return true;

    // Check route access capability
    if (item.url !== "#") {
      return canAccessRoute(item.url);
    }

    return false;
  });


  const handleLogout = async () => {
    await signOut();
  };

  return (
    <TooltipProvider delayDuration={0}>
      <Box
        component="aside"
        sx={{
          position: 'fixed',
          left: 0,
          top: { xs: '56px', sm: '64px' },
          bottom: 0,
          bgcolor: 'background.paper',
          borderRight: 1,
          borderColor: 'divider',
          zIndex: 40,
          display: 'flex',
          flexDirection: 'column',
          py: { xs: 3, sm: 2.5, md: 2, lg: 1.5 },
          gap: { xs: 1.75, sm: 1.5, md: 1.25, lg: 1 },
          overflowY: 'auto',
          transition: 'all 300ms',
          width: isExpanded ? { xs: '20rem', sm: '18rem', md: '16rem', lg: '15rem' } : { xs: '5rem', sm: '4.5rem', md: '4rem', lg: '3.5rem' },
          alignItems: isExpanded ? 'flex-start' : 'center',
          px: isExpanded ? { xs: 3, sm: 2.5, md: 2, lg: 1.5 } : 0,
        }}
      >
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.url);

          if (item.isLogout) {
            const logoutButton = (
              <Box
                component="button"
                onClick={handleLogout}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: 2,
                  transition: 'all 200ms',
                  color: 'error.main',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'error.light' },
                  ...(isExpanded
                    ? { width: '100%', height: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, px: { xs: 3, sm: 2.5, md: 2, lg: 1.5 }, gap: { xs: 3, sm: 2.5, md: 2, lg: 1.5 } }
                    : { width: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, height: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, minHeight: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, minWidth: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, justifyContent: 'center' }),
                }}
                aria-label={item.title}
              >
                <Icon sx={{ height: { lg: 20 }, width: { lg: 20 }, flexShrink: 0 }} />
                {isExpanded && <Box component="span" sx={{ fontSize: { lg: '0.875rem' }, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</Box>}
              </Box>
            );

            if (isExpanded) {
              return <Box key={item.title}>{logoutButton}</Box>;
            }

            return (
              <Tooltip key={item.title}>
                <TooltipTrigger asChild>
                  {logoutButton}
                </TooltipTrigger>
                <TooltipContent side="right" sx={{ fontWeight: 500 }}>
                  {item.title}
                </TooltipContent>
              </Tooltip>
            );
          }

          const navLink = (
            <Box
              component={NavLink}
              to={item.url}
              sx={{ textDecoration: 'none' }}
              aria-label={item.title}
            >
            {({ isActive: _navActive }) => (
            <Box
              component="span"
              sx={{
                display: 'flex',
                alignItems: 'center',
                borderRadius: 2,
                transition: 'all 200ms',
                color: active ? 'text.primary' : 'text.secondary',
                bgcolor: active ? 'action.selected' : 'transparent',
                boxShadow: active ? 1 : 0,
                '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
                ...(isExpanded
                  ? { width: '100%', height: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, px: { xs: 3, sm: 2.5, md: 2, lg: 1.5 }, gap: { xs: 3, sm: 2.5, md: 2, lg: 1.5 } }
                  : { width: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, height: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, minHeight: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, minWidth: { xs: '64px', sm: '56px', md: '48px', lg: '44px' }, justifyContent: 'center' }),
              }}
            >
              <Icon sx={{ height: { lg: 20 }, width: { lg: 20 }, flexShrink: 0 }} />
              {isExpanded && <Box component="span" sx={{ fontSize: { lg: '0.875rem' }, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</Box>}
            </Box>
            )}
            </Box>
          );

          if (isExpanded) {
            return <Box key={item.title}>{navLink}</Box>;
          }

          return (
            <Tooltip key={item.title}>
              <TooltipTrigger asChild>
                {navLink}
              </TooltipTrigger>
              <TooltipContent side="right" sx={{ fontWeight: 500 }}>
                {item.title}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </Box>
    </TooltipProvider>
  );
}
