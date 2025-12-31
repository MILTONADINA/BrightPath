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
      <aside
        className={`fixed left-0 top-14 sm:top-16 bottom-0 bg-sidebar border-r border-border z-40 flex flex-col py-6 sm:py-5 md:py-4 lg:py-3 gap-3.5 sm:gap-3 md:gap-2.5 lg:gap-2 overflow-y-auto transition-all duration-300 ${
          isExpanded ? 'w-80 sm:w-72 md:w-64 lg:w-60' : 'w-20 sm:w-18 md:w-16 lg:w-14'
        } ${isExpanded ? 'items-start px-6 sm:px-5 md:px-4 lg:px-3' : 'items-center'}`}
      >
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.url);

          if (item.isLogout) {
            const logoutButton = (
              <button
                onClick={handleLogout}
                className={`
                  group/icon flex items-center rounded-lg
                  transition-all duration-200 hover-scale-sm touch-manipulation
                  text-destructive hover:bg-destructive/10
                  ${isExpanded ? 'w-full h-16 sm:h-14 md:h-12 lg:h-11 px-6 sm:px-5 md:px-4 lg:px-3 gap-6 sm:gap-5 md:gap-4 lg:gap-3' : 'w-16 h-16 sm:w-14 sm:h-14 md:w-12 md:h-12 lg:w-11 lg:h-11 min-h-[64px] sm:min-h-[56px] md:min-h-[48px] lg:min-h-[44px] min-w-[64px] sm:min-w-[56px] md:min-w-[48px] lg:min-w-[44px] justify-center'}
                `}
                aria-label={item.title}
              >
                <Icon className="h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
                {isExpanded && <span className="text-xl sm:text-lg md:text-base lg:text-sm font-medium truncate">{item.title}</span>}
              </button>
            );

            if (isExpanded) {
              return <div key={item.title}>{logoutButton}</div>;
            }

            return (
              <Tooltip key={item.title}>
                <TooltipTrigger asChild>
                  {logoutButton}
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium">
                  {item.title}
                </TooltipContent>
              </Tooltip>
            );
          }

          const navLink = (
            <NavLink
              to={item.url}
              className={`
                group/icon flex items-center rounded-lg
                transition-all duration-200 hover-scale-sm touch-manipulation
                ${isExpanded ? 'w-full h-16 sm:h-14 md:h-12 lg:h-11 px-6 sm:px-5 md:px-4 lg:px-3 gap-6 sm:gap-5 md:gap-4 lg:gap-3' : 'w-16 h-16 sm:w-14 sm:h-14 md:w-12 md:h-12 lg:w-11 lg:h-11 min-h-[64px] sm:min-h-[56px] md:min-h-[48px] lg:min-h-[44px] min-w-[64px] sm:min-w-[56px] md:min-w-[48px] lg:min-w-[44px] justify-center'}
                ${active
                  ? "bg-muted text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }
              `}
              aria-label={item.title}
            >
              <Icon className="h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
              {isExpanded && <span className="text-xl sm:text-lg md:text-base lg:text-sm font-medium truncate">{item.title}</span>}
            </NavLink>
          );

          if (isExpanded) {
            return <div key={item.title}>{navLink}</div>;
          }

          return (
            <Tooltip key={item.title}>
              <TooltipTrigger asChild>
                {navLink}
              </TooltipTrigger>
              <TooltipContent side="right" className="font-medium">
                {item.title}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </aside>
    </TooltipProvider>
  );
}
