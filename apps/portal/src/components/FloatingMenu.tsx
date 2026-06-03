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
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";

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

export function FloatingMenu() {
  const [open, setOpen] = useState(false);
  const { signOut } = useAuth();
  const { canAccessRoute } = useCapabilities();
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = getMenuItems();

  // Strict filtering: only show items user can access via capabilities
  const filteredItems = menuItems.filter((item) => {
    // Always show logout
    if (item.isLogout) return true;

    // Check route access capability
    if (item.url !== "#") {
      return canAccessRoute(item.url);
    }

    return false;
  });

  const handleItemClick = async (item: typeof menuItems[0]) => {
    if (item.isLogout) {
      await signOut();
      navigate("/auth");
    } else {
      navigate(item.url);
    }
    setOpen(false);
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
            <Box sx={{ gap: { lg: 1.5 } ,  display: 'flex', alignItems: 'center', gap: 3 }}>
              <Box sx={{ height: { lg: 40 }, width: { lg: 40 } , bgcolor: 'text.primary', display: 'flex', height: '64px', width: '64px', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', flexShrink: 0 }}>
                <SchoolIcon sx={{ height: { lg: 24 }, width: { lg: 24 }, color: 'background.paper' }} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <SheetTitle sx={{ fontSize: { lg: '1rem' }, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>SchoolHub</SheetTitle>
                <Box component="span" sx={{ fontSize: { lg: '0.75rem' }, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Management Portal
                </Box>
              </Box>
            </Box>
          </SheetHeader>

          <ScrollArea sx={{ height: { lg: 'calc(100vh-96px)' } }}>
            <Box sx={{ gap: { lg: 0.5 }, p: { lg: 1.5 } ,  display: 'flex', flexDirection: 'column', gap: 1.25, p: 3 }}>
              {filteredItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.url;

                return (
                  <Button
                    key={item.title}
                    variant={isActive ? "secondary" : "ghost"}
                    sx={{ width: '100%', justifyContent: 'flex-start', gap: { lg: 1.5 }, height: { lg: 48 }, minHeight: { lg: '48px' }, fontSize: { lg: '0.875rem' } }}
                    onClick={() => handleItemClick(item)}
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
