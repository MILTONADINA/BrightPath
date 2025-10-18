import { useLocation, NavLink } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";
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
  GraduationCap,
  UserCheck,
  MessageSquare,
  Library,
  LogOut,
  PanelLeftOpen,
  PanelLeftClose,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const getMenuItems = (institutionLevel: string): Array<{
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
      roles: ["admin", "principal", "teacher", "finance", "student", "parent", "school_admin", "platform_admin"],
      isLogout: true,
    },
  ];
};

export function IconSidebar() {
  const location = useLocation();
  const { profile, roles, signOut } = useAuth();
  const [institutionLevel, setInstitutionLevel] = useState<string>("primary");
  const [isExpanded, setIsExpanded] = useState(false);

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
  const visibleMenuItems = menuItems.filter((item) => item.roles.some((role) => userRoles.includes(role)));

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <TooltipProvider delayDuration={0}>
      <aside 
        className={`fixed left-0 top-14 sm:top-16 bottom-0 bg-sidebar border-r border-border z-40 flex flex-col py-4 gap-2 overflow-y-auto transition-all duration-300 ${
          isExpanded ? 'w-56' : 'w-16'
        } ${isExpanded ? 'items-start px-3' : 'items-center'}`}
      >
        {/* Toggle Button */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={`
            group/toggle flex items-center justify-center rounded-lg 
            transition-all duration-200 hover-scale-sm mb-2
            text-muted-foreground hover:bg-muted hover:text-foreground
            ${isExpanded ? 'w-full h-12 px-3' : 'w-12 h-12'}
          `}
          aria-label={isExpanded ? "Collapse sidebar" : "Expand sidebar"}
        >
          {isExpanded ? (
            <>
              <PanelLeftClose className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/toggle:scale-110" />
              <span className="ml-3 text-sm font-medium">Collapse</span>
            </>
          ) : (
            <PanelLeftOpen className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/toggle:scale-110" />
          )}
        </button>
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.url);

          if (item.isLogout) {
            const logoutButton = (
              <button
                onClick={handleLogout}
                className={`
                  group/icon flex items-center rounded-lg 
                  transition-all duration-200 hover-scale-sm
                  text-muted-foreground hover:bg-muted hover:text-foreground
                  ${isExpanded ? 'w-full h-12 px-3 gap-3' : 'w-12 h-12 justify-center'}
                `}
                aria-label={item.title}
              >
                <Icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
                {isExpanded && <span className="text-sm font-medium truncate">{item.title}</span>}
              </button>
            );

            if (isExpanded) {
              return <div key={item.title}>{logoutButton}</div>;
            }

            return (
              <Tooltip key={item.title}>
                <TooltipTrigger asChild>
                  {logoutButton}
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium">
                  {item.title}
                </TooltipContent>
              </Tooltip>
            );
          }

          const navLink = (
            <NavLink
              to={item.url}
              className={`
                group/icon flex items-center rounded-lg 
                transition-all duration-200 hover-scale-sm
                ${isExpanded ? 'w-full h-12 px-3 gap-3' : 'w-12 h-12 justify-center'}
                ${active 
                  ? "bg-muted text-foreground shadow-sm" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }
              `}
              aria-label={item.title}
            >
              <Icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/icon:scale-110" />
              {isExpanded && <span className="text-sm font-medium truncate">{item.title}</span>}
            </NavLink>
          );

          if (isExpanded) {
            return <div key={item.title}>{navLink}</div>;
          }

          return (
            <Tooltip key={item.title}>
              <TooltipTrigger asChild>
                {navLink}
              </TooltipTrigger>
              <TooltipContent side="right" className="font-medium">
                {item.title}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </aside>
    </TooltipProvider>
  );
}
