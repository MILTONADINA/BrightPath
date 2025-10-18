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
    // Owner
    { title: "Organization Console", url: "/owner/console", icon: Building },
    { title: "Org Dashboard", url: "/owner/dashboard", icon: Home },
    { title: "Schools & Tenants", url: "/owner/institutions", icon: Building2 },
    { title: "Billing & Plans", url: "/owner/billing", icon: CreditCard },
    
    // Platform Admin
    { title: "Platform Dashboard", url: "/platform-admin/dashboard", icon: Home },
    { title: "Tenant Directory", url: "/platform-admin/tenants", icon: Building },
    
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
  
  // Debug logging for owner role
  console.log('IconSidebar - User roles:', roles?.map(r => r.role));
  console.log('IconSidebar - Allowed routes:', capabilities.routes);
  
  // Strict filtering: only show items user can access via capabilities
  const visibleMenuItems = menuItems.filter((item) => {
    // Always show logout
    if (item.isLogout) return true;
    
    // Check route access capability
    if (item.url !== "#") {
      const canAccess = canAccessRoute(item.url);
      if (canAccess) {
        console.log(`✓ Showing: ${item.title} (${item.url})`);
      }
      return canAccess;
    }
    
    return false;
  });
  
  console.log('IconSidebar - Visible menu items:', visibleMenuItems.map(i => i.title));

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <TooltipProvider delayDuration={0}>
      <aside 
        className={`fixed left-0 top-14 sm:top-16 bottom-0 bg-sidebar border-r border-border z-40 flex flex-col py-4 gap-2 overflow-y-auto transition-all duration-300 ${
          isExpanded ? 'w-56' : 'w-12'
        } ${isExpanded ? 'items-start px-3' : 'items-center'}`}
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
                  transition-all duration-200 hover-scale-sm
                  text-destructive hover:bg-destructive/10
                  ${isExpanded ? 'w-full h-12 px-3 gap-3' : 'w-12 h-12 justify-center'}
                `}
                aria-label={item.title}
              >
                <Icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
                {isExpanded && <span className="text-sm font-medium truncate">{item.title}</span>}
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
                transition-all duration-200 hover-scale-sm
                ${isExpanded ? 'w-full h-12 px-3 gap-3' : 'w-12 h-12 justify-center'}
                ${active 
                  ? "bg-muted text-foreground shadow-sm" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }
              `}
              aria-label={item.title}
            >
              <Icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
              {isExpanded && <span className="text-sm font-medium truncate">{item.title}</span>}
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
