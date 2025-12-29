/**
 * Role-Based Navigation Hook
 * Returns navigation items based on user's capabilities and plan entitlements
 * STRICT: Only returns items the user can access
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useEntitlements } from "@/hooks/useEntitlements";
import {
  LayoutDashboard,
  Users,
  Settings,
  BookOpen,
  Calendar,
  FileText,
  DollarSign,
  BarChart3,
  MessageSquare,
  Building2,
  School,
  UserCog,
  Shield,
  Flag,
  Package,
  Activity,
  GraduationCap,
  ClipboardCheck,
  FolderKanban,
  Database,
  Bus,
  AlertTriangle,
  Trophy,
  Home,
  Microscope,
  Box,
  Heart,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
  children?: NavItem[];
}

export interface DashboardTile {
  label: string;
  value: string | number;
  change?: string;
  icon: LucideIcon;
  href?: string;
  color: string;
}

export function useRoleNavigation() {
  const { roles, profile } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const { subscription } = useEntitlements();

  const primaryRole = useMemo(() => {
    // Determine primary role based on hierarchy
    const roleHierarchy: Record<string, number> = {
      platform_admin: 100,
      vendor: 100,
      owner: 90,
      admin: 80,
      principal: 70,
      exam_officer: 60,
      hod: 60,
      nurse: 50,
      counselor: 50,
      finance: 50,
      teacher: 40,
      parent: 20,
      student: 10,
    };

    const highest = roles.reduce(
      (max, r) => {
        const level = roleHierarchy[r.role] || 0;
        return level > max.level ? { role: r.role, level } : max;
      },
      { role: "", level: 0 }
    );

    return highest.role;
  }, [roles]);

  const navigationItems = useMemo(() => {
    const items: NavItem[] = [];
    const seenRoutes = new Set<string>(); // Track unique routes to avoid duplicates

    // Debug logging
    if (roles.length === 0) {
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.warn("[useRoleNavigation] User has no roles assigned", {
            userId: profile?.id,
            email: profile?.email,
          });
        })
        .catch(() => console.warn("[useRoleNavigation] Logger import failed"));
    }

    // Helper to add item if route not already added
    const addItem = (item: NavItem) => {
      if (!seenRoutes.has(item.href)) {
        seenRoutes.add(item.href);
        items.push(item);
      }
    };

    // Platform Admin / Vendor
    if (canAccessRoute("/platform-admin")) {
      addItem({
        label: "Platform",
        href: "/platform-admin/dashboard",
        icon: LayoutDashboard,
      });
      addItem({
        label: "Tenants",
        href: "/platform-admin/tenants",
        icon: Building2,
      });
      addItem({
        label: "Subscriptions",
        href: "/platform-admin/subscriptions",
        icon: Package,
      });
      addItem({
        label: "Transfers",
        href: "/platform-admin/transfers",
        icon: UserCog,
      });
      addItem({
        label: "Presets",
        href: "/platform-admin/presets",
        icon: Flag,
      });
      addItem({
        label: "Feature Flags",
        href: "/platform-admin/feature-flags",
        icon: Flag,
      });
      addItem({
        label: "Deployments",
        href: "/platform-admin/deployments",
        icon: Activity,
      });
      addItem({
        label: "Audit Logs",
        href: "/platform-admin/audit-logs",
        icon: FileText,
      });
      addItem({
        label: "Payment Settings",
        href: "/platform-admin/payment-settings",
        icon: DollarSign,
      });
    }

    // Owner
    if (canAccessRoute("/owner/dashboard")) {
      addItem({
        label: "Owner",
        href: "/owner/dashboard",
        icon: LayoutDashboard,
      });
      addItem({ label: "Schools", href: "/owner/schools", icon: School });
      addItem({
        label: "Assign Principals",
        href: "/owner/assign-principals",
        icon: UserCog,
      });
      addItem({
        label: "Transfers",
        href: "/owner/transfer-requests",
        icon: UserCog,
      });
      addItem({ label: "Billing", href: "/owner/billing", icon: DollarSign });
      addItem({ label: "Settings", href: "/owner/settings", icon: Settings });
    }

    // Admin
    if (canAccessRoute("/admin/dashboard")) {
      addItem({
        label: "Admin",
        href: "/admin/dashboard",
        icon: LayoutDashboard,
      });
      addItem({
        label: "Users & Roles",
        href: "/admin/users-roles",
        icon: Users,
      });
      addItem({
        label: "School Settings",
        href: "/admin/school-settings",
        icon: Settings,
      });
      addItem({
        label: "Academic Structure",
        href: "/admin/academic-structure",
        icon: BookOpen,
      });
      addItem({
        label: "Subjects",
        href: "/admin/subjects",
        icon: BookOpen,
      });
      addItem({
        label: "Students",
        href: "/students",
        icon: Users,
      });
      addItem({
        label: "Enrollment",
        href: "/admin/enrollment",
        icon: GraduationCap,
      });
      addItem({
        label: "Transport",
        href: "/admin/transport",
        icon: Bus,
      });
      addItem({
        label: "Disciplinary",
        href: "/admin/disciplinary",
        icon: AlertTriangle,
      });
      addItem({
        label: "Activities",
        href: "/admin/activities",
        icon: Trophy,
      });
      addItem({
        label: "Boarding",
        href: "/admin/boarding",
        icon: Home,
      });
      addItem({
        label: "Exams",
        href: "/admin/exams",
        icon: Microscope,
      });
      addItem({
        label: "Assets",
        href: "/admin/assets",
        icon: Box,
      });
      addItem({
        label: "Integrations",
        href: "/admin/integrations",
        icon: Package,
      });
      addItem({
        label: "Communications",
        href: "/admin/communications-policies",
        icon: MessageSquare,
      });
      addItem({
        label: "Data Tools",
        href: "/admin/data-tools",
        icon: Database,
      });
      addItem({
        label: "Library",
        href: "/library",
        icon: BookOpen,
      });
    }

    // Principal
    if (canAccessRoute("/principal/dashboard")) {
      addItem({
        label: "Principal",
        href: "/principal/dashboard",
        icon: LayoutDashboard,
      });
      addItem({
        label: "Approvals",
        href: "/principal/approvals",
        icon: ClipboardCheck,
      });
      addItem({
        label: "Grade Release",
        href: "/principal/grade-release",
        icon: FileText,
      });
      addItem({
        label: "Broadcast",
        href: "/principal/broadcast",
        icon: MessageSquare,
      });
      addItem({
        label: "Reports",
        href: "/principal/reports",
        icon: BarChart3,
      });
    }

    // Exam Officer
    if (canAccessRoute("/exam/dashboard")) {
      addItem({
        label: "Exams",
        href: "/exam/dashboard",
        icon: LayoutDashboard,
      });
      addItem({
        label: "Assessments",
        href: "/exam/assessments-manager",
        icon: ClipboardCheck,
      });
      addItem({
        label: "Completeness",
        href: "/exam/completeness",
        icon: ClipboardCheck,
      });
      addItem({ label: "Timetable", href: "/exam/timetable", icon: Calendar });
      addItem({ label: "Reports", href: "/exam/reports", icon: BarChart3 });
    }

    // HOD
    if (canAccessRoute("/hod/dashboard")) {
      addItem({ label: "HOD", href: "/hod/dashboard", icon: LayoutDashboard });
      addItem({
        label: "Courses & Staff",
        href: "/hod/department-courses",
        icon: BookOpen,
      });
      addItem({
        label: "Grades",
        href: "/hod/department-grades",
        icon: FileText,
      });
      addItem({
        label: "Communications",
        href: "/hod/department-communications",
        icon: MessageSquare,
      });
    }

    // Finance
    if (canAccessRoute("/finance/dashboard")) {
      addItem({
        label: "Finance",
        href: "/finance/dashboard",
        icon: LayoutDashboard,
      });
      addItem({
        label: "Fee Profiles",
        href: "/finance/fee-profiles",
        icon: FileText,
      });
      addItem({ label: "Invoices", href: "/finance/invoices", icon: FileText });
      addItem({
        label: "Payments",
        href: "/finance/payments-receipts",
        icon: DollarSign,
      });
      addItem({
        label: "Reconciliation",
        href: "/finance/reconciliation",
        icon: ClipboardCheck,
      });
      addItem({ label: "Reports", href: "/finance/reports", icon: BarChart3 });
    }

    // Teacher
    if (canAccessRoute("/teacher/home")) {
      addItem({
        label: "Teaching",
        href: "/teacher/home",
        icon: LayoutDashboard,
      });
      addItem({
        label: "My Classes",
        href: "/teacher/my-classes",
        icon: Users,
      });
      addItem({
        label: "Attendance",
        href: "/teacher/attendance",
        icon: ClipboardCheck,
      });
      addItem({
        label: "Assessments",
        href: "/teacher/assessments",
        icon: ClipboardCheck,
      });
      addItem({
        label: "Grade Entry",
        href: "/teacher/grade-entry",
        icon: FileText,
      });
      addItem({
        label: "Materials",
        href: "/teacher/materials",
        icon: FolderKanban,
      });
      addItem({
        label: "Timetable",
        href: "/teacher/timetable",
        icon: Calendar,
      });
      addItem({
        label: "Messages",
        href: "/teacher/messages",
        icon: MessageSquare,
      });
      addItem({
        label: "Analytics",
        href: "/teacher/analytics",
        icon: BarChart3,
      });
    }

    // Parent
    if (canAccessRoute("/parent/home")) {
      addItem({ label: "Parent", href: "/parent/home", icon: LayoutDashboard });
      addItem({
        label: "Grades",
        href: "/parent/child-grades",
        icon: FileText,
      });
      addItem({
        label: "Attendance",
        href: "/parent/child-attendance",
        icon: ClipboardCheck,
      });
      addItem({ label: "Fees", href: "/parent/child-fees", icon: DollarSign });
      addItem({
        label: "Messages",
        href: "/parent/messages",
        icon: MessageSquare,
      });
      addItem({ label: "Profile", href: "/parent/profile", icon: Settings });
    }

    // Student
    if (canAccessRoute("/student/home")) {
      addItem({
        label: "Student",
        href: "/student/home",
        icon: LayoutDashboard,
      });
      addItem({ label: "Grades", href: "/student/grades", icon: FileText });
      addItem({
        label: "Attendance",
        href: "/student/attendance",
        icon: ClipboardCheck,
      });
      addItem({
        label: "Timetable",
        href: "/student/timetable",
        icon: Calendar,
      });
      addItem({
        label: "Materials",
        href: "/student/materials",
        icon: FolderKanban,
      });
      addItem({ label: "Fees", href: "/student/fees", icon: DollarSign });
      addItem({
        label: "Announcements",
        href: "/student/announcements",
        icon: MessageSquare,
      });
    }

    // Nurse
    if (canAccessRoute("/nurse/dashboard")) {
      addItem({
        label: "Nurse Station",
        href: "/nurse/dashboard",
        icon: LayoutDashboard,
      });
      addItem({
        label: "Medical Records",
        href: "/nurse/records",
        icon: FileText,
      });
      addItem({
        label: "Clinic Visits",
        href: "/nurse/visits",
        icon: Activity,
      });
    }

    // Counselor
    if (canAccessRoute("/counselor/dashboard")) {
      addItem({
        label: "Counseling",
        href: "/counselor/dashboard",
        icon: Heart,
      });
      addItem({
        label: "Sessions",
        href: "/counselor/sessions",
        icon: Calendar,
      });
      addItem({
        label: "Student Welfare",
        href: "/counselor/welfare",
        icon: Shield,
      });
    }

    // Fallback to generic dashboard only if no other dashboards added
    if (items.length === 0 && canAccessRoute("/dashboard")) {
      addItem({
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      });
    }

    // Final warning if still no items
    if (items.length === 0) {
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.warn(
            "[useRoleNavigation] No navigation items generated",
            {
              rolesCount: roles.length,
              roles: roles.map((r) => r.role),
              primaryRole,
            }
          );
        })
        .catch(() => console.warn("[useRoleNavigation] Logger import failed"));
    }

    return items;
  }, [canAccessRoute, roles, primaryRole, profile?.id, profile?.email]);

  return {
    navigationItems,
    primaryRole,
    homeRoute: getHomeRoute(),
  };
}
