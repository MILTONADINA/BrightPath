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
        { label: 'Platform Dashboard', href: '/platform-admin', icon: LayoutDashboard },
        { label: 'Tenants', href: '/platform-admin/tenants', icon: Building2 },
        { label: 'Subscriptions', href: '/platform-admin/subscriptions', icon: Package },
        { label: 'Principal Transfers', href: '/platform-admin/transfers', icon: UserCog },
        { label: 'Country Presets', href: '/platform-admin/presets', icon: Flag },
        { label: 'Feature Flags', href: '/platform-admin/features', icon: Flag },
        { label: 'Audit Logs', href: '/platform-admin/audit', icon: Activity },
      );
    }

    // Owner
    if (canAccessRoute('/owner/dashboard')) {
      items.push(
        { label: 'Organization Dashboard', href: '/owner/dashboard', icon: LayoutDashboard },
        { label: 'Schools', href: '/owner/institutions', icon: School },
        { label: 'Assign Principals', href: '/owner/principals', icon: UserCog },
        { label: 'Transfer Requests', href: '/owner/transfers', icon: UserCog },
        { label: 'Billing & Plans', href: '/owner/billing', icon: DollarSign },
        { label: 'Organization Settings', href: '/owner/settings', icon: Settings },
      );
    }

    // Admin
    if (canAccessRoute('/admin/dashboard')) {
      items.push({ label: 'Admin Dashboard', href: '/admin/dashboard', icon: LayoutDashboard });
    }
    if (canAccessRoute('/users')) {
      items.push({ label: 'Users & Roles', href: '/users', icon: Users });
    }
    if (canAccessRoute('/settings')) {
      items.push({ label: 'School Settings', href: '/settings', icon: Settings });
    }
    if (canAccessRoute('/academic-setup')) {
      items.push({ label: 'Academic Structure', href: '/academic-setup', icon: BookOpen });
    }
    if (canAccessRoute('/students')) {
      items.push({ label: 'Students', href: '/students', icon: GraduationCap });
    }
    if (canAccessRoute('/staff')) {
      items.push({ label: 'Staff', href: '/staff', icon: Users });
    }
    if (canAccessRoute('/integrations')) {
      items.push({ label: 'Integrations', href: '/integrations', icon: Package });
    }
    if (canAccessRoute('/communications/policies')) {
      items.push({ label: 'Communications Policies', href: '/communications/policies', icon: MessageSquare });
    }
    if (canAccessRoute('/data-tools')) {
      items.push({ label: 'Data Tools', href: '/data-tools', icon: Database });
    }

    // Principal
    if (canAccessRoute('/principal/dashboard')) {
      items.push(
        { label: 'Principal Dashboard', href: '/principal/dashboard', icon: LayoutDashboard },
        { label: 'Approvals', href: '/principal/approvals', icon: ClipboardCheck },
        { label: 'Grade Release', href: '/principal/grade-release', icon: FileText },
        { label: 'Communications', href: '/principal/communications', icon: MessageSquare },
        { label: 'Reports', href: '/reports', icon: BarChart3 },
      );
    }

    // Exam Officer
    if (canAccessRoute('/exam/dashboard')) {
      items.push(
        { label: 'Exam Dashboard', href: '/exam/dashboard', icon: LayoutDashboard },
        { label: 'Assessments', href: '/assessments', icon: ClipboardCheck },
        { label: 'Completeness Check', href: '/exam/completeness', icon: ClipboardCheck },
        { label: 'Exam Timetable', href: '/exam/timetable', icon: Calendar },
        { label: 'Exam Reports', href: '/exam/reports', icon: BarChart3 },
      );
    }

    // HOD
    if (canAccessRoute('/hod/dashboard')) {
      items.push(
        { label: 'Department Dashboard', href: '/hod/dashboard', icon: LayoutDashboard },
        { label: 'Department Staff', href: '/hod/staff', icon: Users },
        { label: 'Department Grades', href: '/hod/grades', icon: FileText },
        { label: 'Department Comms', href: '/hod/communications', icon: MessageSquare },
      );
    }

    // Finance
    if (canAccessRoute('/finance/dashboard')) {
      items.push(
        { label: 'Finance Dashboard', href: '/finance/dashboard', icon: LayoutDashboard },
        { label: 'Fee Profiles', href: '/fee-profiles', icon: FileText },
        { label: 'Invoices', href: '/invoices', icon: FileText },
        { label: 'Payments', href: '/payments', icon: DollarSign },
        { label: 'Reconciliation', href: '/finance/reconciliation', icon: ClipboardCheck },
        { label: 'Finance Reports', href: '/finance/reports', icon: BarChart3 },
      );
    }

    // Teacher
    if (canAccessRoute('/teacher/home')) {
      items.push(
        { label: 'Teacher Home', href: '/teacher/home', icon: LayoutDashboard },
        { label: 'My Classes', href: '/teacher/classes', icon: Users },
        { label: 'Attendance', href: '/attendance', icon: ClipboardCheck },
        { label: 'Assessments', href: '/teacher/assessments', icon: ClipboardCheck },
        { label: 'Grade Entry', href: '/teacher/grades', icon: FileText },
        { label: 'Materials', href: '/teacher/materials', icon: FolderKanban },
        { label: 'My Timetable', href: '/teacher/timetable', icon: Calendar },
        { label: 'Messages', href: '/teacher/messages', icon: MessageSquare },
        { label: 'My Analytics', href: '/teacher/analytics', icon: BarChart3 },
      );
    }

    // Parent
    if (canAccessRoute('/parent/home')) {
      items.push(
        { label: 'Parent Home', href: '/parent/home', icon: LayoutDashboard },
        { label: 'Grades', href: '/parent/grades', icon: FileText },
        { label: 'Attendance', href: '/parent/attendance', icon: ClipboardCheck },
        { label: 'Fees & Payments', href: '/parent/fees', icon: DollarSign },
        { label: 'Messages', href: '/parent/messages', icon: MessageSquare },
        { label: 'Profile', href: '/parent/profile', icon: Settings },
      );
    }

    // Student
    if (canAccessRoute('/student/home')) {
      items.push(
        { label: 'Student Home', href: '/student/home', icon: LayoutDashboard },
        { label: 'My Grades', href: '/student/grades', icon: FileText },
        { label: 'My Attendance', href: '/student/attendance', icon: ClipboardCheck },
        { label: 'My Timetable', href: '/student/timetable', icon: Calendar },
        { label: 'Materials', href: '/student/materials', icon: FolderKanban },
        { label: 'My Fees', href: '/student/fees', icon: DollarSign },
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
