import { useLocation, NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import {
  Home,
  Users,
  BookOpen,
  CreditCard,
  UserCog,
  Calendar,
  Building,
  Building2,
  BarChart3,
  GraduationCap,
  UserCheck,
  MessageSquare,
  Library,
  LogOut,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const getMenuItems = (): Array<{
  title: string;
  url: string;
  icon: any;
  isLogout?: boolean;
}> => {
  return [
    // Platform Admin
    { title: "Platform Dashboard", url: "/platform-admin/dashboard", icon: Home },
    { title: "Tenant Directory", url: "/platform-admin/tenants", icon: Building },
    
    // Owner
    
    // Admin
    { title: "Dashboard", url: "/dashboard", icon: Home },
    { title: "Users & Roles", url: "/user-management", icon: Users },
    { title: "School Settings", url: "/settings", icon: UserCog },
    { title: "Academic Setup", url: "/academic-setup", icon: GraduationCap },
    { title: "Students", url: "/students", icon: Users },
    { title: "Staff", url: "/staff", icon: UserCog },
    
    // Principal
    { title: "Analytics", url: "/analytics", icon: BarChart3 },
    { title: "Grade Release", url: "/grades/release", icon: BookOpen },
    
    // Finance
    { title: "Fees", url: "/fees", icon: CreditCard },
    { title: "Invoices", url: "/invoices", icon: BookOpen },
    { title: "Payments", url: "/payments", icon: CreditCard },
    
    // Teacher
    { title: "My Classes", url: "/my-classes", icon: Users },
    { title: "Attendance", url: "/attendance", icon: UserCheck },
    { title: "Grades", url: "/grades", icon: BookOpen },
    { title: "Materials", url: "/materials", icon: Library },
    
    // Parent
    { title: "Parent Home", url: "/parent-dashboard", icon: Home },
    { title: "Child Grades", url: "/child/grades", icon: BookOpen },
    { title: "Fees & Payment", url: "/fees", icon: CreditCard },
    
    // Student
    { title: "My Grades", url: "/grades", icon: BookOpen },
    { title: "My Attendance", url: "/attendance", icon: UserCheck },
    { title: "My Schedule", url: "/calendar", icon: Calendar },
    { title: "Materials", url: "/courses/materials", icon: Library },
    
    // School Admin
    { title: "School Network", url: "/school-admin/institutions", icon: Building2 },
    
    // Logout (all roles)
    { title: "Logout", url: "#", icon: LogOut, isLogout: true },
  ];
};

interface IconSidebarProps {
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
}

export function IconSidebar({ isExpanded, setIsExpanded }: IconSidebarProps) {
  const location = useLocation();
  const { signOut, roles } = useAuth();
  const { canAccessRoute, capabilities } = useCapabilities();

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
        className={`fixed left-0 top-14 sm:top-16 bottom-0 bg-sidebar border-r border-border z-40 flex flex-col py-5 sm:py-4 md:py-3 gap-3 sm:gap-2.5 md:gap-2 overflow-y-auto transition-all duration-300 ${
          isExpanded ? 'w-72 sm:w-64 md:w-60' : 'w-18 sm:w-16 md:w-14'
        } ${isExpanded ? 'items-start px-5 sm:px-4 md:px-3' : 'items-center'}`}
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
                  ${isExpanded ? 'w-full h-14 sm:h-12 md:h-11 px-5 sm:px-4 md:px-3 gap-5 sm:gap-4 md:gap-3' : 'w-14 h-14 sm:w-12 sm:h-12 md:w-11 md:h-11 min-h-[56px] sm:min-h-[48px] md:min-h-[44px] min-w-[56px] sm:min-w-[48px] md:min-w-[44px] justify-center'}
                `}
                aria-label={item.title}
              >
                <Icon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
                {isExpanded && <span className="text-lg sm:text-base md:text-sm font-medium truncate">{item.title}</span>}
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
                ${isExpanded ? 'w-full h-14 sm:h-12 md:h-11 px-5 sm:px-4 md:px-3 gap-5 sm:gap-4 md:gap-3' : 'w-14 h-14 sm:w-12 sm:h-12 md:w-11 md:h-11 min-h-[56px] sm:min-h-[48px] md:min-h-[44px] min-w-[56px] sm:min-w-[48px] md:min-w-[44px] justify-center'}
                ${active 
                  ? "bg-muted text-foreground shadow-sm" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }
              `}
              aria-label={item.title}
            >
              <Icon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
              {isExpanded && <span className="text-lg sm:text-base md:text-sm font-medium truncate">{item.title}</span>}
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
