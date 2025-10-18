import { useState, useEffect } from "react";
import { useLocation, NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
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
  BarChart3,
  LogOut,
  GraduationCap,
  UserCheck,
  MessageSquare,
  Library,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

const getMenuItems = (
  institutionLevel: string,
): Array<{
  title: string;
  url: string;
  icon: any;
  roles: string[];
  isLogout?: boolean;
}> => {
  const libraryLabel = (() => {
    if (["primary", "secondary", "high_school"].includes(institutionLevel)) {
      return "Library & Resources";
    } else if (["university", "college"].includes(institutionLevel)) {
      return "Library & Courses";
    } else if (institutionLevel === "tvet") {
      return "Library & Programs";
    }
    return "Library & Resources";
  })();

  return [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: Home,
      roles: ["admin", "principal", "teacher", "finance", "student", "parent", "school_admin", "platform_admin"],
    },
    { title: "Students", url: "/students", icon: Users, roles: ["admin", "principal", "teacher"] },
    { title: "Academic Management", url: "/academic-setup", icon: GraduationCap, roles: ["admin", "principal"] },
    {
      title: "Grades & Exams",
      url: "/grades",
      icon: BookOpen,
      roles: ["admin", "teacher", "exam_officer", "hod", "student"],
    },
    { title: "Schedule & Calendar", url: "/calendar", icon: Calendar, roles: ["admin", "teacher", "student"] },
    { title: "Attendance", url: "/attendance", icon: UserCheck, roles: ["admin", "teacher", "student"] },
    { title: "Fee Management", url: "/fees", icon: CreditCard, roles: ["admin", "finance", "student", "parent"] },
    { title: "Analytics & Reports", url: "/analytics", icon: BarChart3, roles: ["admin", "principal", "teacher"] },
    { title: "Staff & Team", url: "/staff", icon: UserCog, roles: ["admin", "principal"] },
    { title: "Communication", url: "/communication", icon: MessageSquare, roles: ["admin", "teacher"] },
    { title: libraryLabel, url: "/library", icon: Library, roles: ["admin", "librarian", "student", "teacher", "hod"] },
    { title: "Platform Administration", url: "/platform-admin", icon: Building, roles: ["platform_admin"] },
    { title: "School Management", url: "/school-admin/institutions", icon: Building2, roles: ["school_admin"] },
    { title: "Parent Portal", url: "/parent-dashboard", icon: Home, roles: ["parent"] },
    {
      title: "Logout",
      url: "#",
      icon: LogOut,
      roles: ["admin", "principal", "teacher", "finance", "student", "parent", "school_admin", "platform_admin", "owner"],
      isLogout: true,
    },
  ];
};

export function AppSidebar() {
  const location = useLocation();
  const { state } = useSidebar();
  const { signOut, profile, roles } = useAuth();
  const { canAccessRoute } = useCapabilities();
  const collapsed = state === "collapsed";

  const [institutionLevel, setInstitutionLevel] = useState<string>("primary");

  useEffect(() => {
    const fetchTenantInfo = async () => {
      if (!profile?.tenant_id) return;

      const { data } = await supabase.from("tenants").select("institution_level").eq("id", profile.tenant_id).single();

      if (data?.institution_level) {
        setInstitutionLevel(data.institution_level);
      }
    };

    fetchTenantInfo();
  }, [profile?.tenant_id]);

  const isActive = (url: string) => location.pathname === url;

  const menuItems = getMenuItems(institutionLevel);
  const userRoles = (roles?.map((r) => r.role) || []) as string[];
  
  // Strict filtering: only show items user can access
  const visibleMenuItems = menuItems.filter((item) => {
    // Check role match
    const hasRole = item.roles.some((role) => userRoles.includes(role));
    if (!hasRole) return false;
    
    // Check route access capability
    if (item.url !== "#") {
      return canAccessRoute(item.url);
    }
    
    return true;
  });

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <Sidebar
      collapsible="icon"
      className="border-r bg-sidebar flex flex-col group/sidebar relative h-full"
      aria-label="Main navigation sidebar"
    >
      {/* Keep content pinned to top in all states */}
      <SidebarContent
        className="
          flex-1 px-0 pr-3 gap-0
          flex flex-col !justify-start !items-start
          pt-[68px] sm:pt-[80px] md:pt-[84px] lg:pt-[88px]
          data-[collapsible=icon]:!justify-start
          data-[collapsible=icon]:!items-start
        "
      >
        <SidebarGroup className="p-0 m-0 !items-start">
          <SidebarGroupContent>
            <SidebarMenu
              className="
                gap-1 mt-0
                !justify-start
                data-[collapsible=icon]:!justify-start
              "
            >
              {visibleMenuItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.url);

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild={!item.isLogout}
                      isActive={active}
                      tooltip={collapsed ? item.title : undefined}
                      className={`
                        min-h-[48px] group relative transition-all duration-200
                        ${collapsed ? "pl-0" : "pl-3 sm:pl-4 md:pl-6"}
                        ${active ? "bg-accent text-accent-foreground shadow-sm" : "hover:bg-accent/50"}
                        ${item.isLogout ? "text-destructive hover:text-destructive hover:bg-destructive/10" : ""}
                      `}
                      onClick={item.isLogout ? handleLogout : undefined}
                    >
                      {item.isLogout ? (
                        <>
                          <Icon className="h-5 w-5 shrink-0 transition-transform group-hover:scale-110" />
                          {!collapsed && <span className="truncate text-sm font-medium">{item.title}</span>}
                        </>
                      ) : (
                        <NavLink
                          to={item.url}
                          className={`flex items-center ${collapsed ? "gap-0" : "gap-3"} w-full`}
                          aria-label={item.title}
                        >
                          <Icon className="h-5 w-5 shrink-0 transition-transform group-hover:scale-110" />
                          {!collapsed && <span className="truncate text-sm font-medium">{item.title}</span>}
                        </NavLink>
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {!collapsed && (
        <>
          <Separator />
          <div className="p-4 text-xs text-muted-foreground shrink-0">
            <p className="font-medium">SchoolHub</p>
            <p className="mt-1">School Management System</p>
          </div>
        </>
      )}
    </Sidebar>
  );
}
