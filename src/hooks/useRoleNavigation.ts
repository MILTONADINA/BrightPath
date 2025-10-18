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
  LayoutDashboard, Users, Settings, BookOpen, Calendar, 
  FileText, DollarSign, BarChart3, MessageSquare, Building2,
  School, UserCog, Shield, Flag, Package, Activity, 
  GraduationCap, ClipboardCheck, FolderKanban, Database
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
      finance: 50,
      teacher: 40,
      parent: 20,
      student: 10,
    };

    const highest = roles.reduce((max, r) => {
      const level = roleHierarchy[r.role] || 0;
      return level > max.level ? { role: r.role, level } : max;
    }, { role: '', level: 0 });

    return highest.role;
  }, [roles]);

  const navigationItems = useMemo(() => {
    const items: NavItem[] = [];

    // Platform Admin / Vendor
    if (canAccessRoute('/platform-admin')) {
      items.push(
        { label: 'Dashboard', href: '/platform-admin/dashboard', icon: LayoutDashboard },
        { label: 'Tenants', href: '/platform-admin/tenants', icon: Building2 },
        { label: 'Subscriptions', href: '/platform-admin/subscriptions', icon: Package },
        { label: 'Transfers', href: '/platform-admin/transfers', icon: UserCog },
        { label: 'Presets', href: '/platform-admin/presets', icon: Flag },
        { label: 'Feature Flags', href: '/platform-admin/feature-flags', icon: Flag },
        { label: 'Deployments', href: '/platform-admin/deployments', icon: Activity },
        { label: 'Audit Logs', href: '/platform-admin/audit-logs', icon: FileText },
      );
    }

    // Owner
    if (canAccessRoute('/owner/dashboard')) {
      items.push(
        { label: 'Dashboard', href: '/owner/dashboard', icon: LayoutDashboard },
        { label: 'Schools', href: '/owner/schools', icon: School },
        { label: 'Assign Principals', href: '/owner/assign-principals', icon: UserCog },
        { label: 'Transfers', href: '/owner/transfer-requests', icon: UserCog },
        { label: 'Billing', href: '/owner/billing', icon: DollarSign },
        { label: 'Settings', href: '/owner/settings', icon: Settings },
      );
    }

    // Admin
    if (canAccessRoute('/admin/dashboard')) {
      items.push(
        { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
        { label: 'Users & Roles', href: '/admin/users-roles', icon: Users },
        { label: 'School Settings', href: '/admin/school-settings', icon: Settings },
        { label: 'Academic Structure', href: '/admin/academic-structure', icon: BookOpen },
        { label: 'Enrollment', href: '/admin/enrollment', icon: GraduationCap },
        { label: 'Integrations', href: '/admin/integrations', icon: Package },
        { label: 'Communications', href: '/admin/communications-policies', icon: MessageSquare },
        { label: 'Data Tools', href: '/admin/data-tools', icon: Database },
      );
    }

    // Principal
    if (canAccessRoute('/principal/dashboard')) {
      items.push(
        { label: 'Dashboard', href: '/principal/dashboard', icon: LayoutDashboard },
        { label: 'Approvals', href: '/principal/approvals', icon: ClipboardCheck },
        { label: 'Grade Release', href: '/principal/grade-release', icon: FileText },
        { label: 'Broadcast', href: '/principal/broadcast', icon: MessageSquare },
        { label: 'Reports', href: '/principal/reports', icon: BarChart3 },
      );
    }

    // Exam Officer
    if (canAccessRoute('/exam/dashboard')) {
      items.push(
        { label: 'Dashboard', href: '/exam/dashboard', icon: LayoutDashboard },
        { label: 'Assessments', href: '/exam/assessments-manager', icon: ClipboardCheck },
        { label: 'Completeness', href: '/exam/completeness', icon: ClipboardCheck },
        { label: 'Timetable', href: '/exam/timetable', icon: Calendar },
        { label: 'Reports', href: '/exam/reports', icon: BarChart3 },
      );
    }

    // HOD
    if (canAccessRoute('/hod/dashboard')) {
      items.push(
        { label: 'Dashboard', href: '/hod/dashboard', icon: LayoutDashboard },
        { label: 'Courses & Staff', href: '/hod/department-courses', icon: BookOpen },
        { label: 'Grades', href: '/hod/department-grades', icon: FileText },
        { label: 'Communications', href: '/hod/department-communications', icon: MessageSquare },
      );
    }

    // Finance
    if (canAccessRoute('/finance/dashboard')) {
      items.push(
        { label: 'Dashboard', href: '/finance/dashboard', icon: LayoutDashboard },
        { label: 'Fee Profiles', href: '/finance/fee-profiles', icon: FileText },
        { label: 'Invoices', href: '/finance/invoices', icon: FileText },
        { label: 'Payments', href: '/finance/payments-receipts', icon: DollarSign },
        { label: 'Reconciliation', href: '/finance/reconciliation', icon: ClipboardCheck },
        { label: 'Reports', href: '/finance/reports', icon: BarChart3 },
      );
    }

    // Teacher
    if (canAccessRoute('/teacher/home')) {
      items.push(
        { label: 'Home', href: '/teacher/home', icon: LayoutDashboard },
        { label: 'My Classes', href: '/teacher/my-classes', icon: Users },
        { label: 'Attendance', href: '/teacher/attendance', icon: ClipboardCheck },
        { label: 'Assessments', href: '/teacher/assessments', icon: ClipboardCheck },
        { label: 'Grade Entry', href: '/teacher/grade-entry', icon: FileText },
        { label: 'Materials', href: '/teacher/materials', icon: FolderKanban },
        { label: 'Timetable', href: '/teacher/timetable', icon: Calendar },
        { label: 'Messages', href: '/teacher/messages', icon: MessageSquare },
        { label: 'Analytics', href: '/teacher/analytics', icon: BarChart3 },
      );
    }

    // Parent
    if (canAccessRoute('/parent/home')) {
      items.push(
        { label: 'Home', href: '/parent/home', icon: LayoutDashboard },
        { label: 'Grades', href: '/parent/child-grades', icon: FileText },
        { label: 'Attendance', href: '/parent/child-attendance', icon: ClipboardCheck },
        { label: 'Fees', href: '/parent/child-fees', icon: DollarSign },
        { label: 'Messages', href: '/parent/messages', icon: MessageSquare },
        { label: 'Profile', href: '/parent/profile', icon: Settings },
      );
    }

    // Student
    if (canAccessRoute('/student/home')) {
      items.push(
        { label: 'Home', href: '/student/home', icon: LayoutDashboard },
        { label: 'Grades', href: '/student/grades', icon: FileText },
        { label: 'Attendance', href: '/student/attendance', icon: ClipboardCheck },
        { label: 'Timetable', href: '/student/timetable', icon: Calendar },
        { label: 'Materials', href: '/student/materials', icon: FolderKanban },
        { label: 'Fees', href: '/student/fees', icon: DollarSign },
        { label: 'Announcements', href: '/student/announcements', icon: MessageSquare },
      );
    }

    // Fallback to generic dashboard if user has access
    if (items.length === 0 && canAccessRoute('/dashboard')) {
      items.push({ label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard });
    }

    return items;
  }, [canAccessRoute]);

  return {
    navigationItems,
    primaryRole,
    homeRoute: getHomeRoute(),
  };
}
