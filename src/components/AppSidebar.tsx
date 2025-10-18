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
    { title: "Network Overview", url: "/owner/network", icon: BarChart3 },
    { title: "Billing & Plans", url: "/owner/billing", icon: CreditCard },
    { title: "Transfer Requests", url: "/owner/transfers", icon: UserCheck },
    { title: "Org Settings", url: "/owner/settings", icon: UserCog },
    
    // Platform Admin
    { title: "Platform Dashboard", url: "/platform-admin/dashboard", icon: Home },
    { title: "Tenant Directory", url: "/platform-admin/tenants", icon: Building },
    { title: "Subscriptions", url: "/platform-admin/subscriptions", icon: CreditCard },
    { title: "Principal Transfers", url: "/platform-admin/transfers", icon: UserCheck },
    { title: "Country Presets", url: "/platform-admin/presets", icon: UserCog },
    { title: "Feature Flags", url: "/platform-admin/feature-flags", icon: BookOpen },
    { title: "System Settings", url: "/platform-admin/settings", icon: UserCog },
    
    // Admin
    { title: "Dashboard", url: "/dashboard", icon: Home },
    { title: "Users & Roles", url: "/user-management", icon: Users },
    { title: "School Settings", url: "/settings", icon: UserCog },
    { title: "Academic Setup", url: "/academic-setup", icon: GraduationCap },
    { title: "Staff Management", url: "/staff", icon: UserCog },
    { title: "Student Management", url: "/students", icon: Users },
    { title: "Integrations", url: "/integrations", icon: BookOpen },
    { title: "Comms Settings", url: "/communication/settings", icon: MessageSquare },
    { title: "Data Tools", url: "/data-tools", icon: BookOpen },
    
    // Principal
    { title: "Analytics", url: "/analytics", icon: BarChart3 },
    { title: "Reports", url: "/reports", icon: BookOpen },
    { title: "Approvals", url: "/approvals", icon: UserCheck },
    { title: "Grade Release", url: "/grades/release", icon: BookOpen },
    { title: "Broadcast Comms", url: "/communication/broadcast", icon: MessageSquare },
    
    // Exam Officer
    { title: "Assessments", url: "/assessments/manage", icon: BookOpen },
    { title: "Verification", url: "/assessments/verification", icon: UserCheck },
    { title: "Exam Schedule", url: "/exams/schedule", icon: Calendar },
    { title: "Exam Reports", url: "/exams/reports", icon: BarChart3 },
    
    // HOD
    { title: "Department Dashboard", url: "/department/courses", icon: Home },
    { title: "Dept Staff", url: "/department/staff", icon: Users },
    { title: "Dept Grades", url: "/department/grades", icon: BookOpen },
    { title: "Dept Comms", url: "/department/communication", icon: MessageSquare },
    
    // Finance
    { title: "Finance Dashboard", url: "/dashboard", icon: Home },
    { title: "Fee Profiles", url: "/fees/profiles", icon: CreditCard },
    { title: "Invoices", url: "/invoices", icon: BookOpen },
    { title: "Bulk Invoices", url: "/invoices/bulk", icon: BookOpen },
    { title: "Payments", url: "/payments", icon: CreditCard },
    { title: "Reconciliation", url: "/payments/reconcile", icon: UserCheck },
    { title: "Aging Reports", url: "/reports/aging", icon: BarChart3 },
    { title: "Finance Reports", url: "/reports/finance", icon: BarChart3 },
    
    // Teacher
    { title: "My Classes", url: "/my-classes", icon: Users },
    { title: "Attendance", url: "/attendance", icon: UserCheck },
    { title: "Assessments", url: "/assessments", icon: BookOpen },
    { title: "Grades", url: "/grades", icon: BookOpen },
    { title: "Materials", url: "/materials", icon: Library },
    { title: "My Calendar", url: "/calendar", icon: Calendar },
    { title: "Communication", url: "/communication", icon: MessageSquare },
    
    // Parent
    { title: "Parent Home", url: "/parent-dashboard", icon: Home },
    { title: "Child Grades", url: "/child/grades", icon: BookOpen },
    { title: "Child Attendance", url: "/child/attendance", icon: UserCheck },
    { title: "Fees & Payment", url: "/fees", icon: CreditCard },
    { title: "Messages", url: "/communication", icon: MessageSquare },
    { title: "Profile", url: "/profile", icon: Users },
    
    // Student
    { title: "Student Home", url: "/dashboard", icon: Home },
    { title: "My Grades", url: "/grades", icon: BookOpen },
    { title: "My Attendance", url: "/attendance", icon: UserCheck },
    { title: "My Schedule", url: "/calendar", icon: Calendar },
    { title: "Course Materials", url: "/courses/materials", icon: Library },
    { title: "My Fees", url: "/fees", icon: CreditCard },
    { title: "Messages", url: "/messages", icon: MessageSquare },
    
    // School Admin
    { title: "School Network", url: "/school-admin/institutions", icon: Building2 },
    { title: "Network Dashboard", url: "/school-admin/dashboard", icon: Home },
    
    // Logout (all roles)
    {
      title: "Logout",
      url: "#",
      icon: LogOut,
      isLogout: true,
    },
  ];
};

export function AppSidebar() {
  const location = useLocation();
  const { state } = useSidebar();
  const { signOut } = useAuth();
  const { canAccessRoute } = useCapabilities();
  const collapsed = state === "collapsed";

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
