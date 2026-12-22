import { toast } from "sonner";
import { useLocation, NavLink } from "react-router-dom";
import ApartmentIcon from "@mui/icons-material/Apartment";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import HomeIcon from "@mui/icons-material/Home";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import LocalLibraryIcon from "@mui/icons-material/LocalLibrary";
import LogoutIcon from "@mui/icons-material/Logout";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import UploadIcon from "@mui/icons-material/Upload";
import type { SvgIconComponent } from '@mui/icons-material';
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { declaredEntryInRelease, navigationAudience } from "@/components/navigation/capability-projection/teacherEntries";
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
import Box from "@mui/material/Box";

const getMenuItems = (): Array<{
  title: string;
  url: string;
  icon: SvgIconComponent;
  isLogout?: boolean;
}> => {
  return [
    // Platform Admin
    { title: "Platform Dashboard", url: "/platform-admin/dashboard", icon: HomeIcon },
    { title: "Tenant Directory", url: "/platform-admin/tenants", icon: ApartmentIcon },

    // Owner
    { title: "Subscriptions", url: "/platform-admin/subscriptions", icon: CreditCardIcon },
    { title: "Principal Transfers", url: "/platform-admin/transfers", icon: HowToRegIcon },
    { title: "Country Presets", url: "/platform-admin/presets", icon: ManageAccountsIcon },
    { title: "Feature Flags", url: "/platform-admin/feature-flags", icon: MenuBookIcon },
    { title: "System Settings", url: "/platform-admin/settings", icon: ManageAccountsIcon },

    // Admin
    { title: "Dashboard", url: "/dashboard", icon: HomeIcon },
    { title: "Users & Roles", url: "/admin/users-roles", icon: PeopleIcon },
    { title: "School Settings", url: "/settings", icon: ManageAccountsIcon },
    { title: "Academic Setup", url: "/admin/academic-structure", icon: SchoolIcon },
    { title: "Staff Management", url: "/staff", icon: ManageAccountsIcon },
    { title: "Student Management", url: "/students", icon: PeopleIcon },
    { title: "Integrations", url: "/admin/integrations", icon: MenuBookIcon },
    { title: "Comms Settings", url: "/communication", icon: ChatIcon },
    { title: "Data Tools", url: "/admin/data-tools", icon: MenuBookIcon },
    { title: "Data Import", url: "/admin/data-tools", icon: UploadIcon },

    // Principal
    { title: "Analytics", url: "/analytics", icon: BarChartIcon },
    { title: "Reports", url: "/reports", icon: MenuBookIcon },
    { title: "Approvals", url: "/principal/approvals", icon: HowToRegIcon },
    { title: "Grade Release", url: "/principal/grade-release", icon: MenuBookIcon },
    { title: "Broadcast Comms", url: "/principal/broadcast", icon: ChatIcon },

    // Exam Officer
    { title: "Assessments", url: "/exam/assessments-manager", icon: MenuBookIcon },
    { title: "Verification", url: "/exam/completeness", icon: HowToRegIcon },
    { title: "Exam Schedule", url: "/exam/timetable", icon: CalendarTodayIcon },
    { title: "Exam Reports", url: "/exam/reports", icon: BarChartIcon },

    // HOD
    { title: "Department Dashboard", url: "/hod/department-courses", icon: HomeIcon },
    { title: "Dept Staff", url: "/hod/dashboard", icon: PeopleIcon },
    { title: "Dept Grades", url: "/hod/department-grades", icon: MenuBookIcon },
    { title: "Dept Comms", url: "/hod/department-communications", icon: ChatIcon },

    // Finance
    { title: "Finance Dashboard", url: "/finance/dashboard", icon: HomeIcon },
    { title: "Fee Profiles", url: "/finance/fee-profiles", icon: CreditCardIcon },
    { title: "Invoices", url: "/finance/invoices", icon: MenuBookIcon },
    { title: "Bulk Invoices", url: "/finance/invoices", icon: MenuBookIcon },
    { title: "Payments", url: "/finance/payments", icon: CreditCardIcon },
    { title: "Reconciliation", url: "/finance/reconciliation", icon: HowToRegIcon },
    { title: "Aging Reports", url: "/finance/reports", icon: BarChartIcon },
    { title: "Finance Reports", url: "/finance/reports", icon: BarChartIcon },

    // Teacher
    { title: "My Classes", url: "/teacher/my-classes", icon: PeopleIcon },
    { title: "Attendance", url: "/attendance/tracker", icon: HowToRegIcon },
    { title: "Assessments", url: "/teacher/assessments", icon: MenuBookIcon },
    { title: "Grades", url: "/grades/manager", icon: MenuBookIcon },
    { title: "Materials", url: "/teacher/materials", icon: LocalLibraryIcon },
    { title: "My Calendar", url: "/calendar", icon: CalendarTodayIcon },
    { title: "Communication", url: "/communication", icon: ChatIcon },

    // Parent
    { title: "Parent Home", url: "/parent/home", icon: HomeIcon },
    { title: "Child Attendance", url: "/parent/child-attendance", icon: HowToRegIcon },
    { title: "Fees & Payment", url: "/parent/child-fees", icon: CreditCardIcon },
    { title: "Messages", url: "/parent/messages", icon: ChatIcon },
    { title: "Profile", url: "/parent/profile", icon: PeopleIcon },

    // Student
    { title: "Student Home", url: "/student/home", icon: HomeIcon },
    { title: "My Grades", url: "/student/grades", icon: MenuBookIcon },
    { title: "My Attendance", url: "/student/attendance", icon: HowToRegIcon },
    { title: "My Schedule", url: "/student/timetable", icon: CalendarTodayIcon },
    { title: "Course Materials", url: "/student/materials", icon: LocalLibraryIcon },
    { title: "My Fees", url: "/student/fees", icon: CreditCardIcon },
    { title: "Messages", url: "/messaging/inbox", icon: ChatIcon },

    // School Admin
    { title: "School Network", url: "/owner/schools", icon: BusinessIcon },
    { title: "Network Dashboard", url: "/owner/dashboard", icon: HomeIcon },

    // Logout (all roles)
    {
      title: "Logout",
      url: "#",
      icon: LogoutIcon,
      isLogout: true,
    },
  ];
};

export function AppSidebar() {
  const location = useLocation();
  const { state } = useSidebar();
  const { signOut, roles } = useAuth();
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
      return canAccessRoute(item.url) && declaredEntryInRelease(item.url, { audience: navigationAudience(roles) });
    }

    return false;
  });

  const handleLogout = async () => {
    try {
      await signOut();
    } catch {
      toast.error("Failed to sign out");
    }
  };

  return (
    <Sidebar
      collapsible="icon"
      sx={{ borderRight: 1, borderColor: 'divider', display: 'flex', flexDirection: 'column', position: 'relative', height: '100%' }}
      aria-label="Main navigation sidebar"
    >
      {/* Keep content pinned to top in all states */}
          <SidebarContent
        sx={{ flex: 1, px: 0, pr: { md: 1.5 }, gap: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'flex-start', pt: { xs: '88px', sm: '84px', md: '80px', lg: '72px' } }}
      >
        <SidebarGroup sx={{ p: 0, m: 0, alignItems: 'flex-start' }}>
          <SidebarGroupContent>
            <SidebarMenu
              sx={{ gap: { md: 0.5 }, mt: 0, justifyContent: 'flex-start' }}
            >
              {visibleMenuItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.url);

                return (
                  <SidebarMenuItem key={`${item.title}:${item.url}`}>
                    <SidebarMenuButton
                      asChild={!item.isLogout}
                      isActive={active}
                      tooltip={collapsed ? item.title : undefined}
                      sx={{
                        minHeight: { xs: '64px', sm: '56px', md: '48px', lg: '44px' },
                        position: 'relative',
                        transition: 'all 200ms',
                        pl: collapsed ? 0 : { xs: 3, sm: 2.5, md: 2, lg: 1.5 },
                        ...(active ? { bgcolor: 'action.selected', boxShadow: 1 } : { '&:hover': { bgcolor: 'action.hover' } }),
                        ...(item.isLogout ? { color: 'error.main', '&:hover': { color: 'error.main', bgcolor: 'error.light' } } : {}),
                      }}
                      onClick={item.isLogout ? () => { void handleLogout(); } : undefined}
                    >
                      {item.isLogout ? (
                        <>
                          <Icon sx={{ height: { lg: 20 }, width: { lg: 20 }, flexShrink: 0 }} />
                          {!collapsed && <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: { lg: '0.875rem' }, fontWeight: 500 }}>{item.title}</Box>}
                        </>
                      ) : (
                        <Box
                          component={NavLink}
                          to={item.url}
                          sx={{ display: 'flex', alignItems: 'center', gap: collapsed ? 0 : 2.5, width: '100%', textDecoration: 'none', color: 'inherit' }}
                          aria-label={item.title}
                        >
                          <Icon sx={{ height: { lg: 20 }, width: { lg: 20 }, flexShrink: 0 }} />
                          {!collapsed && <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: { lg: '0.875rem' }, fontWeight: 500 }}>{item.title}</Box>}
                        </Box>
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
          <Box sx={{ p: 3.5, fontSize: '1.125rem', color: 'text.secondary', flexShrink: 0 }}>
            <Box component="p" sx={{ fontWeight: 500, fontSize: '1.25rem' }}>BrightPath</Box>
            <Box component="p" sx={{ mt: 1.5, fontSize: '1.125rem' }}>School Management System</Box>
          </Box>
        </>
      )}
    </Sidebar>
  );
}
