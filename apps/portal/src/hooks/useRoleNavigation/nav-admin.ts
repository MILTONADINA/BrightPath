/**
 * Navigation items for admin, principal, exam officer, HOD, and finance roles
 */

import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import BiotechIcon from "@mui/icons-material/Biotech";
import ChatIcon from "@mui/icons-material/Chat";
import ClassIcon from "@mui/icons-material/Class";
import DashboardIcon from "@mui/icons-material/Dashboard";
import DescriptionIcon from "@mui/icons-material/Description";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import GroupsIcon from "@mui/icons-material/Groups";
import HomeIcon from "@mui/icons-material/Home";
import InventoryIcon from "@mui/icons-material/Inventory";
import LocalLibraryIcon from "@mui/icons-material/LocalLibrary";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import StorageIcon from "@mui/icons-material/Storage";
import WarningIcon from "@mui/icons-material/Warning";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import ChecklistIcon from "@mui/icons-material/Checklist";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ReceiptIcon from "@mui/icons-material/Receipt";

import type { AddItemFn, CanAccessRouteFn } from "./types";

// Aliases for backward compatibility
const Box = Inventory2Icon;

export function addAdminNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  if (canAccessRoute("/admin/role-grants")) {
    addItem({ label: "School access", href: "/admin/role-grants", icon: PeopleIcon });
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
      label: "Grading Policy",
      href: "/academic/assessment-policies",
      icon: MenuBookIcon,
    });
    // List A BP-ASSESSMENT-DEFINE-001 (school administrator): the definition screen.
    addItem({
      label: "Assessment Definitions",
      href: "/academic/assessment-definitions",
      icon: AssignmentTurnedInIcon,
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
    if (canAccessRoute("/finance/bank-transfers")) {
      addItem({
        label: "Bank Transfers",
        href: "/finance/bank-transfers",
        icon: ReceiptIcon,
      });
    }
    addItem({ label: "Reports", href: "/finance/reports", icon: BarChartIcon });
  }
  // FR-021: the grade chain starts at these two screens. A grant-only
  // administrator has no dashboard, so each is offered on its own admission.
  if (canAccessRoute("/academic/assessment-policies")) {
    addItem({ label: "Grading Policy", href: "/academic/assessment-policies", icon: MenuBookIcon });
  }
  if (canAccessRoute("/academic/assessment-definitions")) {
    addItem({ label: "Assessment Definitions", href: "/academic/assessment-definitions", icon: AssignmentTurnedInIcon });
  }
}
