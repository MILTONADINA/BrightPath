/**
 * Role-Based Navigation Hook
 * Returns navigation items based on user's capabilities and plan entitlements
 * STRICT: Only returns items the user can access
 */

import { useMemo } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import BiotechIcon from "@mui/icons-material/Biotech";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import ChecklistIcon from "@mui/icons-material/Checklist";
import ClassIcon from "@mui/icons-material/Class";
import DashboardIcon from "@mui/icons-material/Dashboard";
import DescriptionIcon from "@mui/icons-material/Description";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import FavoriteIcon from "@mui/icons-material/Favorite";
import GroupsIcon from "@mui/icons-material/Groups";
import HomeIcon from "@mui/icons-material/Home";
import InventoryIcon from "@mui/icons-material/Inventory";
import LocalLibraryIcon from "@mui/icons-material/LocalLibrary";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import QuizIcon from "@mui/icons-material/Quiz";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SchoolIcon from "@mui/icons-material/School";
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
import StorageIcon from "@mui/icons-material/Storage";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import TimelineIcon from "@mui/icons-material/Timeline";
import ToggleOnIcon from "@mui/icons-material/ToggleOn";
import TuneIcon from "@mui/icons-material/Tune";
import WarningIcon from "@mui/icons-material/Warning";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import FolderIcon from "@mui/icons-material/Folder";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import BuildIcon from "@mui/icons-material/Build";
import HandshakeIcon from "@mui/icons-material/Handshake";
import EngineeringIcon from "@mui/icons-material/Engineering";
import type { SvgIconComponent } from "@mui/icons-material";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useEntitlements } from "@/hooks/useEntitlements";

// Aliases for backward compatibility
const Box = Inventory2Icon;
const FolderKanban = FolderIcon;

export interface NavItem {
  label: string;
  href: string;
  icon: SvgIconComponent;
  badge?: string | number;
  children?: NavItem[];
}

export interface DashboardTile {
  label: string;
  value: string | number;
  change?: string;
  icon: SvgIconComponent;
  href?: string;
  color: string;
}

export function useRoleNavigation() {
  const { roles, profile } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const { subscription: _subscription } = useEntitlements(); // Reserved for plan-based nav filtering

  const primaryRole = useMemo(() => {
    // Determine primary role based on hierarchy
    const roleHierarchy: Record<string, number> = {
      platform_admin: 100,
      vendor: 100,
      owner: 90,
      admin: 80,
      principal: 70,
      // University hierarchy
      vice_chancellor: 95,
      dean: 75,
      department_chair: 65,
      registrar: 60,
      lecturer: 45,
      // TVET hierarchy
      tvet_principal: 95,
      tvet_hod: 65,
      industrial_liaison: 60,
      tvet_instructor: 45,
      workshop_supervisor: 55,
      // Support roles
      security_officer: 50,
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
        icon: DashboardIcon,
      });
      addItem({
        label: "Tenants",
        href: "/platform-admin/tenants",
        icon: BusinessIcon,
      });
      addItem({
        label: "Subscriptions",
        href: "/platform-admin/subscriptions",
        icon: InventoryIcon,
      });
      addItem({
        label: "Transfers",
        href: "/platform-admin/transfers",
        icon: ManageAccountsIcon,
      });
      addItem({
        label: "Presets",
        href: "/platform-admin/presets",
        icon: TuneIcon,
      });
      addItem({
        label: "Feature Flags",
        href: "/platform-admin/feature-flags",
        icon: ToggleOnIcon,
      });
      addItem({
        label: "Deployments",
        href: "/platform-admin/deployments",
        icon: TimelineIcon,
      });
      addItem({
        label: "Audit Logs",
        href: "/platform-admin/audit-logs",
        icon: DescriptionIcon,
      });
      addItem({
        label: "Payment Settings",
        href: "/platform-admin/payment-settings",
        icon: AttachMoneyIcon,
      });
    }

    // Owner
    if (canAccessRoute("/owner/dashboard")) {
      addItem({
        label: "Owner",
        href: "/owner/dashboard",
        icon: DashboardIcon,
      });
      addItem({ label: "Schools", href: "/owner/schools", icon: SchoolIcon });
      addItem({
        label: "Assign Principals",
        href: "/owner/assign-principals",
        icon: ManageAccountsIcon,
      });
      addItem({
        label: "Transfers",
        href: "/owner/transfer-requests",
        icon: SwapHorizIcon,
      });
      addItem({ label: "Billing", href: "/owner/billing", icon: AttachMoneyIcon });
      addItem({ label: "Settings", href: "/owner/settings", icon: SettingsIcon });
    }

    // Admin
    if (canAccessRoute("/admin/dashboard")) {
      addItem({
        label: "Admin",
        href: "/admin/dashboard",
        icon: DashboardIcon,
      });
      addItem({
        label: "Users & Roles",
        href: "/admin/users-roles",
        icon: PeopleIcon,
      });
      addItem({
        label: "School Settings",
        href: "/admin/school-settings",
        icon: SettingsIcon,
      });
      addItem({
        label: "Academic Structure",
        href: "/admin/academic-structure",
        icon: MenuBookIcon,
      });
      addItem({
        label: "Subjects",
        href: "/admin/subjects",
        icon: ClassIcon,
      });
      addItem({
        label: "Students",
        href: "/students",
        icon: GroupsIcon,
      });
      addItem({
        label: "Staff",
        href: "/hr/staff-directory",
        icon: PeopleIcon,
      });
      addItem({
        label: "Classes",
        href: "/admin/classes",
        icon: ClassIcon,
      });
      addItem({
        label: "Attendance",
        href: "/attendance/tracker",
        icon: EventAvailableIcon,
      });
      addItem({
        label: "Enrollment",
        href: "/admin/enrollment",
        icon: SchoolIcon,
      });
      addItem({
        label: "Transport",
        href: "/admin/transport",
        icon: DirectionsBusIcon,
      });
      addItem({
        label: "Disciplinary",
        href: "/admin/disciplinary",
        icon: WarningIcon,
      });
      addItem({
        label: "Activities",
        href: "/admin/activities",
        icon: EmojiEventsIcon,
      });
      addItem({
        label: "Boarding",
        href: "/admin/boarding",
        icon: HomeIcon,
      });
      addItem({
        label: "Exams",
        href: "/admin/exams",
        icon: BiotechIcon,
      });
      addItem({
        label: "Assets",
        href: "/admin/assets",
        icon: Box,
      });
      addItem({
        label: "Integrations",
        href: "/admin/integrations",
        icon: InventoryIcon,
      });
      addItem({
        label: "Communications",
        href: "/admin/communications-policies",
        icon: ChatIcon,
      });
      addItem({
        label: "Data Tools",
        href: "/admin/data-tools",
        icon: StorageIcon,
      });
      addItem({
        label: "Library",
        href: "/library",
        icon: LocalLibraryIcon,
      });
    }

    // Principal
    if (canAccessRoute("/principal/dashboard")) {
      addItem({
        label: "Principal",
        href: "/principal/dashboard",
        icon: DashboardIcon,
      });
      addItem({
        label: "Approvals",
        href: "/principal/approvals",
        icon: AssignmentTurnedInIcon,
      });
      addItem({
        label: "Grade Release",
        href: "/principal/grade-release",
        icon: DescriptionIcon,
      });
      addItem({
        label: "Broadcast",
        href: "/principal/broadcast",
        icon: ChatIcon,
      });
      addItem({
        label: "Reports",
        href: "/principal/reports",
        icon: BarChartIcon,
      });
    }

    // Exam Officer
    if (canAccessRoute("/exam/dashboard")) {
      addItem({
        label: "Exams",
        href: "/exam/dashboard",
        icon: DashboardIcon,
      });
      addItem({
        label: "Assessments",
        href: "/exam/assessments-manager",
        icon: AssignmentTurnedInIcon,
      });
      addItem({
        label: "Completeness",
        href: "/exam/completeness",
        icon: ChecklistIcon,
      });
      addItem({ label: "Timetable", href: "/exam/timetable", icon: CalendarTodayIcon });
      addItem({ label: "Reports", href: "/exam/reports", icon: BarChartIcon });
    }

    // HOD
    if (canAccessRoute("/hod/dashboard")) {
      addItem({ label: "HOD", href: "/hod/dashboard", icon: DashboardIcon });
      addItem({
        label: "Courses & Staff",
        href: "/hod/department-courses",
        icon: MenuBookIcon,
      });
      addItem({
        label: "Grades",
        href: "/hod/department-grades",
        icon: DescriptionIcon,
      });
      addItem({
        label: "Communications",
        href: "/hod/department-communications",
        icon: ChatIcon,
      });
    }

    // Finance
    if (canAccessRoute("/finance/dashboard")) {
      addItem({
        label: "Finance",
        href: "/finance/dashboard",
        icon: DashboardIcon,
      });
      addItem({
        label: "Fee Profiles",
        href: "/finance/fee-profiles",
        icon: DescriptionIcon,
      });
      addItem({ label: "Invoices", href: "/finance/invoices", icon: ReceiptIcon });
      addItem({
        label: "Payments",
        href: "/finance/payments-receipts",
        icon: AttachMoneyIcon,
      });
      addItem({
        label: "Reconciliation",
        href: "/finance/reconciliation",
        icon: AssignmentTurnedInIcon,
      });
      addItem({ label: "Reports", href: "/finance/reports", icon: BarChartIcon });
    }

    // Teacher
    if (canAccessRoute("/teacher/home")) {
      addItem({
        label: "Teaching",
        href: "/teacher/home",
        icon: DashboardIcon,
      });
      addItem({
        label: "My Classes",
        href: "/teacher/my-classes",
        icon: PeopleIcon,
      });
      addItem({
        label: "Attendance",
        href: "/teacher/attendance",
        icon: EventAvailableIcon,
      });
      addItem({
        label: "Assessments",
        href: "/teacher/assessments",
        icon: QuizIcon,
      });
      addItem({
        label: "Grade Entry",
        href: "/teacher/grade-entry",
        icon: DescriptionIcon,
      });
      addItem({
        label: "Materials",
        href: "/teacher/materials",
        icon: FolderKanban,
      });
      addItem({
        label: "Timetable",
        href: "/teacher/timetable",
        icon: CalendarTodayIcon,
      });
      addItem({
        label: "Messages",
        href: "/teacher/messages",
        icon: ChatIcon,
      });
      addItem({
        label: "Analytics",
        href: "/teacher/analytics",
        icon: BarChartIcon,
      });
    }

    // Parent
    if (canAccessRoute("/parent/home")) {
      addItem({ label: "Parent", href: "/parent/home", icon: DashboardIcon });
      addItem({
        label: "Grades",
        href: "/parent/child-grades",
        icon: DescriptionIcon,
      });
      addItem({
        label: "Attendance",
        href: "/parent/child-attendance",
        icon: AssignmentTurnedInIcon,
      });
      addItem({ label: "Fees", href: "/parent/child-fees", icon: AttachMoneyIcon });
      addItem({
        label: "Messages",
        href: "/parent/messages",
        icon: ChatIcon,
      });
      addItem({ label: "Profile", href: "/parent/profile", icon: SettingsIcon });
    }

    // Student
    if (canAccessRoute("/student/home")) {
      addItem({
        label: "Student",
        href: "/student/home",
        icon: DashboardIcon,
      });
      addItem({ label: "Grades", href: "/student/grades", icon: DescriptionIcon });
      addItem({
        label: "Attendance",
        href: "/student/attendance",
        icon: AssignmentTurnedInIcon,
      });
      addItem({
        label: "Timetable",
        href: "/student/timetable",
        icon: CalendarTodayIcon,
      });
      addItem({
        label: "Materials",
        href: "/student/materials",
        icon: FolderKanban,
      });
      addItem({ label: "Fees", href: "/student/fees", icon: AttachMoneyIcon });
      addItem({
        label: "Announcements",
        href: "/student/announcements",
        icon: ChatIcon,
      });
    }

    // Nurse
    if (canAccessRoute("/nurse/dashboard")) {
      addItem({
        label: "Nurse Station",
        href: "/nurse/dashboard",
        icon: DashboardIcon,
      });
      addItem({
        label: "Medical Records",
        href: "/nurse/records",
        icon: DescriptionIcon,
      });
      addItem({
        label: "Clinic Visits",
        href: "/nurse/visits",
        icon: TimelineIcon,
      });
    }

    // Counselor
    if (canAccessRoute("/counselor/dashboard")) {
      addItem({
        label: "Counseling",
        href: "/counselor/dashboard",
        icon: FavoriteIcon,
      });
      addItem({
        label: "Sessions",
        href: "/counselor/sessions",
        icon: CalendarTodayIcon,
      });
      addItem({
        label: "Student Welfare",
        href: "/counselor/welfare",
        icon: FavoriteIcon,
      });
    }

    // Vice Chancellor (University)
    if (canAccessRoute("/university/vc/dashboard")) {
      addItem({
        label: "University",
        href: "/university/vc/dashboard",
        icon: AccountBalanceIcon,
      });
      addItem({
        label: "Faculty Overview",
        href: "/university/vc/dashboard",
        icon: SchoolIcon,
      });
    }

    // Dean (University)
    if (canAccessRoute("/university/dean/dashboard")) {
      addItem({
        label: "Dean",
        href: "/university/dean/dashboard",
        icon: AccountBalanceIcon,
      });
    }

    // Lecturer (University)
    if (canAccessRoute("/university/lecturer/dashboard")) {
      addItem({
        label: "Lecturer",
        href: "/university/lecturer/dashboard",
        icon: ClassIcon,
      });
    }

    // Registrar (University)
    if (canAccessRoute("/university/registrar/dashboard")) {
      addItem({
        label: "Registrar",
        href: "/university/registrar/dashboard",
        icon: DescriptionIcon,
      });
    }

    // Department Chair (University)
    if (canAccessRoute("/university/department-chair/dashboard")) {
      addItem({
        label: "Department",
        href: "/university/department-chair/dashboard",
        icon: GroupsIcon,
      });
    }

    // TVET Principal
    if (canAccessRoute("/tvet/principal/dashboard")) {
      addItem({
        label: "TVET Admin",
        href: "/tvet/principal/dashboard",
        icon: BuildIcon,
      });
    }

    // TVET Instructor
    if (canAccessRoute("/tvet/instructor/dashboard")) {
      addItem({
        label: "Instructor",
        href: "/tvet/instructor/dashboard",
        icon: EngineeringIcon,
      });
    }

    // Industrial Liaison (TVET)
    if (canAccessRoute("/tvet/liaison/dashboard")) {
      addItem({
        label: "Industry Liaison",
        href: "/tvet/liaison/dashboard",
        icon: HandshakeIcon,
      });
    }

    // TVET HOD
    if (canAccessRoute("/tvet/hod/dashboard")) {
      addItem({
        label: "Trade HOD",
        href: "/tvet/hod/dashboard",
        icon: MenuBookIcon,
      });
    }

    // Workshop Supervisor (TVET)
    if (canAccessRoute("/tvet/workshop/dashboard")) {
      addItem({
        label: "Workshop",
        href: "/tvet/workshop/dashboard",
        icon: BuildIcon,
      });
    }

    // Security Officer
    if (canAccessRoute("/security/dashboard")) {
      addItem({
        label: "Security",
        href: "/security/dashboard",
        icon: SecurityIcon,
      });
    }

    // Matron (Boarding)
    if (canAccessRoute("/matron/dashboard")) {
      addItem({
        label: "Matron",
        href: "/matron/dashboard",
        icon: HomeIcon,
      });
    }

    // Warden (Hostel)
    if (canAccessRoute("/warden/dashboard")) {
      addItem({
        label: "Warden",
        href: "/warden/dashboard",
        icon: HomeIcon,
      });
    }

    // DVC (University)
    if (canAccessRoute("/university/dvc/dashboard")) {
      addItem({
        label: "DVC Academic",
        href: "/university/dvc/dashboard",
        icon: AccountBalanceIcon,
      });
    }

    // Librarian
    if (canAccessRoute("/librarian/dashboard")) {
      addItem({
        label: "Library",
        href: "/librarian/dashboard",
        icon: LocalLibraryIcon,
      });
    }

    // Bursar
    if (canAccessRoute("/bursar/dashboard")) {
      addItem({
        label: "Bursar",
        href: "/bursar/dashboard",
        icon: AttachMoneyIcon,
      });
    }

    // Alumni Officer
    if (canAccessRoute("/alumni/dashboard")) {
      addItem({
        label: "Alumni",
        href: "/alumni/dashboard",
        icon: SchoolIcon,
      });
    }

    // Sports Coach
    if (canAccessRoute("/sports/dashboard")) {
      addItem({
        label: "Sports",
        href: "/sports/dashboard",
        icon: EmojiEventsIcon,
      });
    }

    // Lab Technician
    if (canAccessRoute("/lab/dashboard")) {
      addItem({
        label: "Lab",
        href: "/lab/dashboard",
        icon: ScienceIcon,
      });
    }

    // Transport Officer
    if (canAccessRoute("/transport/dashboard")) {
      addItem({
        label: "Transport",
        href: "/transport/dashboard",
        icon: DirectionsBusIcon,
      });
    }

    // Procurement Officer
    if (canAccessRoute("/procurement/dashboard")) {
      addItem({
        label: "Procurement",
        href: "/procurement/dashboard",
        icon: ShoppingCartIcon,
      });
    }

    // Maintenance Officer
    if (canAccessRoute("/maintenance/dashboard")) {
      addItem({
        label: "Maintenance",
        href: "/maintenance/dashboard",
        icon: BuildIcon,
      });
    }

    // Catering Manager
    if (canAccessRoute("/catering/dashboard")) {
      addItem({
        label: "Catering",
        href: "/catering/dashboard",
        icon: RestaurantIcon,
      });
    }

    // IT Support
    if (canAccessRoute("/it/dashboard")) {
      addItem({
        label: "IT Support",
        href: "/it/dashboard",
        icon: ComputerIcon,
      });
    }

    // Store Keeper
    if (canAccessRoute("/stores/dashboard")) {
      addItem({
        label: "Stores",
        href: "/stores/dashboard",
        icon: InventoryIcon,
      });
    }

    // Fallback to generic dashboard only if no other dashboards added
    if (items.length === 0 && canAccessRoute("/dashboard")) {
      addItem({
        label: "Dashboard",
        href: "/dashboard",
        icon: DashboardIcon,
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
