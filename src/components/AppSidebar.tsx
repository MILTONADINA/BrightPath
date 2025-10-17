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
  const { state } = useSidebar();
  const { signOut, profile, hasRole } = useAuth();
  const collapsed = state === "collapsed";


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
    <Sidebar collapsible="icon" className="border-r bg-sidebar">
      {/* Header with branding */}
      <SidebarHeader className="border-b p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-sm font-semibold">{tenantName}</span>
              <span className="text-xs text-muted-foreground">School Management</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 text-xs font-medium text-muted-foreground">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent className="mt-2">
            <SidebarMenu>
              {visibleMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild={!item.isLogout}
                    isActive={isActive(item.url)}
                    tooltip={collapsed ? item.title : undefined}
                    className={`
                      group/item relative transition-all duration-200
                      ${isActive(item.url) 
                        ? "bg-primary/10 text-primary font-medium shadow-sm" 
                        : "hover:bg-accent hover:text-accent-foreground"
                      }
                      ${item.isLogout 
                        ? "text-destructive hover:bg-destructive/10 hover:text-destructive" 
                        : ""
                      }
                      hover:shadow-md hover:-translate-y-0.5
                    `}
                    onClick={item.isLogout ? signOut : undefined}
                  >
                    {item.isLogout ? (
                      <>
                        <item.icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/item:scale-110" />
                        <span className="truncate">{item.title}</span>
                      </>
                    ) : (
                      <NavLink to={item.url} className="flex items-center gap-2 w-full">
                        <item.icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/item:scale-110" />
                        <span className="truncate">{item.title}</span>
                      </NavLink>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t p-3">
        {!collapsed && (
          <div className="text-xs text-muted-foreground text-center">
            © 2025 {tenantName}
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
