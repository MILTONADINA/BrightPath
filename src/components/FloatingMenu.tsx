import { useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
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

const getMenuItems = (institutionLevel: string) => {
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

export function FloatingMenu() {
  const [open, setOpen] = useState(false);
  const { signOut, profile, roles } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const institutionLevel = profile?.school_id ? "primary" : "primary";
  const menuItems = getMenuItems(institutionLevel);

  const userRoles = (roles?.map((r) => r.role) || []) as string[];
  const filteredItems = menuItems.filter((item) =>
    item.roles.some((role) => userRoles.includes(role))
  );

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
        className="h-9 w-9 sm:h-10 sm:w-10 touch-manipulation"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[280px] sm:w-[320px] p-0">
          <SheetHeader className="border-b p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-foreground shrink-0">
                <GraduationCap className="h-5 w-5 text-background" />
              </div>
              <div className="flex flex-col min-w-0">
                <SheetTitle className="text-base font-bold truncate">SchoolHub</SheetTitle>
                <span className="text-xs text-muted-foreground truncate">
                  {profile?.school_id ? "School Portal" : "Management"}
                </span>
              </div>
            </div>
          </SheetHeader>

          <ScrollArea className="h-[calc(100vh-80px)]">
            <div className="flex flex-col gap-1 p-4">
              {filteredItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.url;

                return (
                  <Button
                    key={item.title}
                    variant={isActive ? "secondary" : "ghost"}
                    className="w-full justify-start gap-3 h-11"
                    onClick={() => handleItemClick(item)}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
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
