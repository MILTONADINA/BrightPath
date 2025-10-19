import { useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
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
  Package,
  BarChart3,
  Settings,
  LogOut,
  GraduationCap,
  UserCheck,
  MessageSquare,
  Mail,
  Plug,
  Library,
  DollarSign,
  Menu,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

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
        className="h-11 w-11 sm:h-10 sm:w-10 min-h-[44px] sm:min-h-[40px] min-w-[44px] sm:min-w-[40px] touch-manipulation"
        aria-label="Open menu"
      >
        <Menu className="h-7 w-7 sm:h-6 sm:w-6" />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[85vw] max-w-[340px] sm:max-w-[320px] sm:w-[320px] p-0">
          <SheetHeader className="border-b p-5 sm:p-4">
            <div className="flex items-center gap-4 sm:gap-3">
              <div className="flex h-12 w-12 sm:h-10 sm:w-10 items-center justify-center rounded-md bg-foreground shrink-0">
                <GraduationCap className="h-7 w-7 sm:h-6 sm:w-6 text-background" />
              </div>
              <div className="flex flex-col min-w-0">
                <SheetTitle className="text-xl sm:text-lg font-bold truncate">SchoolHub</SheetTitle>
                <span className="text-base sm:text-sm text-muted-foreground truncate">
                  Management Portal
                </span>
              </div>
            </div>
          </SheetHeader>

          <ScrollArea className="h-[calc(100vh-96px)] sm:h-[calc(100vh-88px)]">
            <div className="flex flex-col gap-1.5 sm:gap-1 p-4 sm:p-3">
              {filteredItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.url;

                return (
                  <Button
                    key={item.title}
                    variant={isActive ? "secondary" : "ghost"}
                    className="w-full justify-start gap-4 sm:gap-3 h-14 sm:h-12 min-h-[56px] sm:min-h-[48px] btn-interactive text-base sm:text-sm touch-manipulation"
                    onClick={() => handleItemClick(item)}
                  >
                    <Icon className="h-6 w-6 sm:h-5 sm:w-5 shrink-0 icon-pulse" />
                    <span className="truncate">{item.title}</span>
                  </Button>
                );
              })}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}
