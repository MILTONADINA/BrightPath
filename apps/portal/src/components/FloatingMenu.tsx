import type { SvgIconProps } from "@mui/material/SvgIcon";
import { useState } from "react";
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
import MenuIcon from "@mui/icons-material/Menu";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useMenuOpeners } from "@/components/navigation/capability-projection/useMenuOpeners";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { toast } from "sonner";

const getMenuItems = (): Array<{
  title: string;
  url: string;
  icon: React.ComponentType<SvgIconProps>;
  isLogout?: boolean;
}> => {
  return [
    // Platform Admin
    { title: "Platform Dashboard", url: "/platform-admin/dashboard", icon: HomeIcon },
    { title: "Tenant Directory", url: "/platform-admin/tenants", icon: ApartmentIcon },

    // Owner

    // Admin
    { title: "Dashboard", url: "/dashboard", icon: HomeIcon },
    { title: "Users & Roles", url: "/admin/users-roles", icon: PeopleIcon },
    { title: "School Settings", url: "/settings", icon: ManageAccountsIcon },
    { title: "Academic Setup", url: "/admin/academic-structure", icon: SchoolIcon },
    { title: "Students", url: "/students", icon: PeopleIcon },
    { title: "Staff", url: "/staff", icon: ManageAccountsIcon },

    // Principal
    { title: "Analytics", url: "/analytics", icon: BarChartIcon },
    { title: "Grade Release", url: "/principal/grade-release", icon: MenuBookIcon },

    // Finance
    { title: "Fees", url: "/finance/dashboard", icon: CreditCardIcon },
    { title: "Invoices", url: "/finance/invoices", icon: MenuBookIcon },
    { title: "Payments", url: "/finance/payments", icon: CreditCardIcon },

    // Teacher
    { title: "My Classes", url: "/teacher/my-classes", icon: PeopleIcon },
    { title: "Attendance", url: "/attendance/tracker", icon: HowToRegIcon },
    { title: "Grades", url: "/grades/manager", icon: MenuBookIcon },
    { title: "Materials", url: "/teacher/materials", icon: LocalLibraryIcon },

    // Parent
    { title: "Parent Home", url: "/parent/home", icon: HomeIcon },
    { title: "Fees & Payment", url: "/parent/child-fees", icon: CreditCardIcon },

    // Student
    { title: "My Grades", url: "/student/grades", icon: MenuBookIcon },
    { title: "My Attendance", url: "/student/attendance", icon: HowToRegIcon },
    { title: "My Schedule", url: "/student/timetable", icon: CalendarTodayIcon },
    { title: "Materials", url: "/student/materials", icon: LocalLibraryIcon },

    // School Admin
    { title: "School Network", url: "/owner/schools", icon: BusinessIcon },

    // Logout (all roles)
    { title: "Logout", url: "#", icon: LogoutIcon, isLogout: true },
  ];
};

export function FloatingMenu() {
  const [open, setOpen] = useState(false);
  const { signOut } = useAuth();
  const { canAccessRoute } = useCapabilities();
  const openersAdmitted = useMenuOpeners();
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = getMenuItems();

  // Strict filtering: only show items user can access via capabilities
  const filteredItems = menuItems.filter((item) => {
    // Always show logout
    if (item.isLogout) return true;

    // Check route access capability
    if (item.url !== "#") {
      return canAccessRoute(item.url) && openersAdmitted(item.url);
    }

    return false;
  });

  const handleItemClick = async (item: typeof menuItems[0]) => {
    try {
      if (item.isLogout) {
        await signOut();
        void navigate("/auth"); // void: router navigation does not reject unhandled
      } else {
        void navigate(item.url); // void: router navigation does not reject unhandled
      }
      setOpen(false);
    } catch (error: unknown) {
      prodConsole.error("[FloatingMenu] Navigation action failed:", error);
      toast.error("Something went wrong. Please try again.");
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        sx={{ height: { lg: 40 }, width: { lg: 40 }, minHeight: { lg: '40px' }, minWidth: { lg: '40px' } }}
        aria-label="Open menu"
      >
        <MenuIcon sx={{ height: { lg: 20 }, width: { lg: 20 } }} aria-hidden="true" />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" sx={{ width: { lg: '320px' }, maxWidth: { lg: '320px' }, p: 0 }}>
          <SheetHeader sx={{ borderBottom: 1, borderColor: 'divider', p: { lg: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 3, lg: 1.5 } }}>
              <Box sx={{ bgcolor: 'text.primary', display: 'flex', height: { xs: '64px', lg: 40 }, width: { xs: '64px', lg: 40 }, alignItems: 'center', justifyContent: 'center', borderRadius: '6px', flexShrink: 0 }}>
                <SchoolIcon sx={{ height: { lg: 24 }, width: { lg: 24 }, color: 'background.paper' }} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <SheetTitle sx={{ fontSize: { lg: '1rem' }, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>BrightPath</SheetTitle>
                <Box component="span" sx={{ fontSize: { lg: '0.75rem' }, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Management Portal
                </Box>
              </Box>
            </Box>
          </SheetHeader>

          <ScrollArea sx={{ height: { lg: 'calc(100vh-96px)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.25, lg: 0.5 }, p: { xs: 3, lg: 1.5 } }}>
              {filteredItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.url;

                return (
                  <Button
                    key={item.url}
                    variant={isActive ? "secondary" : "ghost"}
                    sx={{ width: '100%', justifyContent: 'flex-start', gap: { lg: 1.5 }, height: { lg: 48 }, minHeight: { lg: '48px' }, fontSize: { lg: '0.875rem' } }}
                    onClick={() => { void handleItemClick(item); }}
                  >
                    <Icon sx={{ height: { lg: 20 }, width: { lg: 20 }, flexShrink: 0 }} />
                    <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</Box>
                  </Button>
                );
              })}
            </Box>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}
