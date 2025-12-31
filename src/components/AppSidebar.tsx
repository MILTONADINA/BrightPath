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
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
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
  icon: React.ComponentType<{ className?: string }>;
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
    { title: "Users & Roles", url: "/user-management", icon: PeopleIcon },
    { title: "School Settings", url: "/settings", icon: ManageAccountsIcon },
    { title: "Academic Setup", url: "/academic-setup", icon: SchoolIcon },
    { title: "Staff Management", url: "/staff", icon: ManageAccountsIcon },
    { title: "Student Management", url: "/students", icon: PeopleIcon },
    { title: "Integrations", url: "/integrations", icon: MenuBookIcon },
    { title: "Comms Settings", url: "/communication/settings", icon: ChatIcon },
    { title: "Data Tools", url: "/data-tools", icon: MenuBookIcon },
    { title: "Data Import", url: "/admin/data-import", icon: UploadIcon },

    // Principal
    { title: "Analytics", url: "/analytics", icon: BarChartIcon },
    { title: "Reports", url: "/reports", icon: MenuBookIcon },
    { title: "Approvals", url: "/approvals", icon: HowToRegIcon },
    { title: "Grade Release", url: "/grades/release", icon: MenuBookIcon },
    { title: "Broadcast Comms", url: "/communication/broadcast", icon: ChatIcon },

    // Exam Officer
    { title: "Assessments", url: "/assessments/manage", icon: MenuBookIcon },
    { title: "Verification", url: "/assessments/verification", icon: HowToRegIcon },
    { title: "Exam Schedule", url: "/exams/schedule", icon: CalendarTodayIcon },
    { title: "Exam Reports", url: "/exams/reports", icon: BarChartIcon },

    // HOD
    { title: "Department Dashboard", url: "/department/courses", icon: HomeIcon },
    { title: "Dept Staff", url: "/department/staff", icon: PeopleIcon },
    { title: "Dept Grades", url: "/department/grades", icon: MenuBookIcon },
    { title: "Dept Comms", url: "/department/communication", icon: ChatIcon },

    // Finance
    { title: "Finance Dashboard", url: "/dashboard", icon: HomeIcon },
    { title: "Fee Profiles", url: "/fees/profiles", icon: CreditCardIcon },
    { title: "Invoices", url: "/invoices", icon: MenuBookIcon },
    { title: "Bulk Invoices", url: "/invoices/bulk", icon: MenuBookIcon },
    { title: "Payments", url: "/payments", icon: CreditCardIcon },
    { title: "Reconciliation", url: "/payments/reconcile", icon: HowToRegIcon },
    { title: "Aging Reports", url: "/reports/aging", icon: BarChartIcon },
    { title: "Finance Reports", url: "/reports/finance", icon: BarChartIcon },

    // Teacher
    { title: "My Classes", url: "/my-classes", icon: PeopleIcon },
    { title: "Attendance", url: "/attendance", icon: HowToRegIcon },
    { title: "Assessments", url: "/assessments", icon: MenuBookIcon },
    { title: "Grades", url: "/grades", icon: MenuBookIcon },
    { title: "Materials", url: "/materials", icon: LocalLibraryIcon },
    { title: "My Calendar", url: "/calendar", icon: CalendarTodayIcon },
    { title: "Communication", url: "/communication", icon: ChatIcon },

    // Parent
    { title: "Parent Home", url: "/parent-dashboard", icon: HomeIcon },
    { title: "Child Grades", url: "/child/grades", icon: MenuBookIcon },
    { title: "Child Attendance", url: "/child/attendance", icon: HowToRegIcon },
    { title: "Fees & Payment", url: "/fees", icon: CreditCardIcon },
    { title: "Messages", url: "/communication", icon: ChatIcon },
    { title: "Profile", url: "/profile", icon: PeopleIcon },

    // Student
    { title: "Student Home", url: "/dashboard", icon: HomeIcon },
    { title: "My Grades", url: "/grades", icon: MenuBookIcon },
    { title: "My Attendance", url: "/attendance", icon: HowToRegIcon },
    { title: "My Schedule", url: "/calendar", icon: CalendarTodayIcon },
    { title: "Course Materials", url: "/courses/materials", icon: LocalLibraryIcon },
    { title: "My Fees", url: "/fees", icon: CreditCardIcon },
    { title: "Messages", url: "/messages", icon: ChatIcon },

    // School Admin
    { title: "School Network", url: "/school-admin/institutions", icon: BusinessIcon },
    { title: "Network Dashboard", url: "/school-admin/dashboard", icon: HomeIcon },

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
          flex-1 px-0 pr-5 sm:pr-4 md:pr-3 gap-0
          flex flex-col !justify-start !items-start
          pt-[88px] sm:pt-[84px] md:pt-[80px] lg:pt-[72px]
          data-[collapsible=icon]:!justify-start
          data-[collapsible=icon]:!items-start
        "
      >
        <SidebarGroup className="p-0 m-0 !items-start">
          <SidebarGroupContent>
            <SidebarMenu
              className="
                gap-3 sm:gap-2 md:gap-1 mt-0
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
                        min-h-[64px] sm:min-h-[56px] md:min-h-[48px] lg:min-h-[44px] group relative transition-all duration-200 touch-manipulation
                        ${collapsed ? "pl-0" : "pl-6 sm:pl-5 md:pl-4 lg:pl-3"}
                        ${active ? "bg-accent text-accent-foreground shadow-sm" : "hover:bg-accent/50"}
                        ${item.isLogout ? "text-destructive hover:text-destructive hover:bg-destructive/10" : ""}
                      `}
                      onClick={item.isLogout ? handleLogout : undefined}
                    >
                      {item.isLogout ? (
                        <>
                          <Icon className="h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5 shrink-0 transition-transform group-hover:scale-110" />
                          {!collapsed && <span className="truncate text-xl sm:text-lg md:text-base lg:text-sm font-medium">{item.title}</span>}
                        </>
                      ) : (
                        <NavLink
                          to={item.url}
                          className={`flex items-center ${collapsed ? "gap-0" : "gap-5 sm:gap-4 md:gap-3"} w-full`}
                          aria-label={item.title}
                        >
                          <Icon className="h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5 shrink-0 transition-transform group-hover:scale-110" />
                          {!collapsed && <span className="truncate text-xl sm:text-lg md:text-base lg:text-sm font-medium">{item.title}</span>}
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
          <div className="p-7 sm:p-6 md:p-5 lg:p-4 text-lg sm:text-base md:text-sm lg:text-xs text-muted-foreground shrink-0">
            <p className="font-medium text-xl sm:text-lg md:text-base lg:text-sm">SchoolHub</p>
            <p className="mt-3 sm:mt-2.5 md:mt-2 lg:mt-1 text-lg sm:text-base md:text-sm lg:text-xs">School Management System</p>
          </div>
        </>
      )}
    </Sidebar>
  );
}
