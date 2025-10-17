import { useState, useEffect } from "react";
import { useLocation, NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Home,
  Users,
  BookOpen,
  CreditCard,
  UserCog,
  Calendar,
  Building,
  Building2,
  Package,
  BarChart3,
  Settings,
  LogOut,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  MessageSquare,
  FileText,
  Plug,
  Mail,
  Library,
  DollarSign,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/theme-toggle";

const getMenuItems = (institutionLevel: string): Array<{
  title: string;
  url: string;
  icon: any;
  roles: string[];
  isLogout?: boolean;
}> => {
  // Determine appropriate label for library based on institution type
  const libraryLabel = (() => {
    if (["primary", "secondary", "high_school"].includes(institutionLevel)) {
      return "Library & Classes";
    } else if (["university", "college"].includes(institutionLevel)) {
      return "Library & Courses";
    } else if (institutionLevel === "tvet") {
      return "Library & Programs";
    }
    return "Library & Resources";
  })();

  return [
    { title: "Dashboard", url: "/dashboard", icon: Home, roles: ["admin", "principal", "teacher", "finance", "student", "parent", "school_admin", "platform_admin"] },
    { title: "Students", url: "/students", icon: Users, roles: ["admin", "principal", "teacher"] },
    { title: "Grades & Exams", url: "/grades", icon: BookOpen, roles: ["admin", "teacher", "exam_officer", "hod", "student"] },
    { title: "Analytics & Reports", url: "/analytics", icon: BarChart3, roles: ["admin", "principal", "teacher"] },
    { title: "Fee Management", url: "/fees", icon: CreditCard, roles: ["admin", "finance", "student", "parent"] },
    { title: "Attendance", url: "/attendance", icon: UserCheck, roles: ["admin", "teacher", "student"] },
    { title: "Staff", url: "/staff", icon: UserCog, roles: ["admin", "principal"] },
    { title: "Timetable", url: "/timetable", icon: Calendar, roles: ["admin", "teacher", "student"] },
    { title: "Communication", url: "/communication", icon: MessageSquare, roles: ["admin", "teacher"] },
    { title: libraryLabel, url: "/library", icon: Library, roles: ["admin", "librarian", "student", "teacher", "hod"] },
    { title: "Calendar", url: "/calendar", icon: Calendar, roles: ["admin", "teacher", "student"] },
    { title: "Academic Setup", url: "/academic-setup", icon: GraduationCap, roles: ["admin", "principal"] },
    { title: "Subject Catalog", url: "/admin/subjects", icon: BookOpen, roles: ["admin", "principal"] },
    { title: "User Invitations", url: "/admin/invitations", icon: Mail, roles: ["admin", "principal"] },
    { title: "Integrations", url: "/integrations", icon: Plug, roles: ["admin", "school_admin"] },
    { title: "Platform Admin Console", url: "/platform-admin", icon: Building, roles: ["platform_admin"] },
    { title: "Platform Dashboard", url: "/platform-admin", icon: Building, roles: ["platform_admin"] },
    { title: "Subscription Plans", url: "/platform/subscription-plans", icon: DollarSign, roles: ["platform_admin", "vendor"] },
    { title: "Tenant Management", url: "/tenants", icon: Building, roles: ["school_admin"] },
    { title: "My Institutions", url: "/school-admin/institutions", icon: Building2, roles: ["school_admin"] },
    { title: "Parent Dashboard", url: "/parent-dashboard", icon: Home, roles: ["parent"] },
    { title: "Student Details", url: "/parent-portal", icon: UserCheck, roles: ["parent"] },
    { title: "Subscription", url: "/settings/subscription", icon: Package, roles: ["admin", "principal", "school_admin"] },
    { title: "Settings", url: "/settings", icon: Settings, roles: ["admin", "principal", "teacher", "finance", "student", "parent", "school_admin", "platform_admin"] },
    { title: "Logout", url: "#", icon: LogOut, roles: ["admin", "principal", "teacher", "finance", "student", "parent", "school_admin", "platform_admin"], isLogout: true },
  ];
};

export function AppSidebar() {
  const location = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const { signOut, profile, roles, hasRole } = useAuth();
  const collapsed = state === "collapsed";

  const handleMenuItemClick = () => {
    if (!collapsed) {
      toggleSidebar();
    }
  };

  const [institutionLevel, setInstitutionLevel] = useState<string>("secondary");
  const [tenantName, setTenantName] = useState<string>("SchoolHub");

  useEffect(() => {
    const fetchTenantInfo = async () => {
      if (!profile?.tenant_id) return;
      
      const { data } = await supabase
        .from("tenants")
        .select("institution_level, name")
        .eq("id", profile.tenant_id)
        .single();
      
      if (data?.institution_level) {
        setInstitutionLevel(data.institution_level);
      }
      if (data?.name) {
        setTenantName(data.name);
      }
    };
    
    fetchTenantInfo();
  }, [profile?.tenant_id]);

  const isActive = (url: string) => location.pathname === url;

  const menuItems = getMenuItems(institutionLevel);
  const excludedTopLevel = new Set(["Settings", "Integrations", "Subscription", "Subscription Plans"]);
  const visibleMenuItems = menuItems
    .filter((item) => item.roles.some((role) => hasRole(role)))
    .filter((item) => !excludedTopLevel.has(item.title));

  return (
    <Sidebar collapsible="icon" className="border-r">
      <SidebarHeader className="border-b p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-md bg-foreground shrink-0">
              <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6 text-background" />
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-sm sm:text-base font-bold truncate">SchoolHub</span>
                <span className="text-xs text-muted-foreground truncate">{tenantName}</span>
              </div>
            )}
          </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={toggleSidebar}
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </Button>
              <Button variant="ghost" size="icon" asChild>
                <NavLink to="/settings" aria-label="Settings">
                  <Settings className="h-4 w-4" />
                </NavLink>
              </Button>
              <ThemeToggle />
            </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="overflow-y-auto">
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs sm:text-sm">Main Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild={!item.isLogout}
                    isActive={isActive(item.url)}
                    tooltip={item.title}
                    className={`min-h-[44px] touch-manipulation ${
                      item.isLogout ? "text-destructive hover:text-destructive hover:bg-destructive/10" : ""
                    }`}
                    onClick={item.isLogout ? signOut : handleMenuItemClick}
                  >
                    {item.isLogout ? (
                      <>
                        <item.icon className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                        {!collapsed && (
                          <span className="truncate text-sm sm:text-base">{item.title}</span>
                        )}
                      </>
                    ) : (
                      <NavLink to={item.url} preventScrollReset>
                        <item.icon className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                        {!collapsed && (
                          <span className="truncate text-sm sm:text-base">{item.title}</span>
                        )}
                      </NavLink>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t p-3 sm:p-4"></SidebarFooter>
    </Sidebar>
  );
}
