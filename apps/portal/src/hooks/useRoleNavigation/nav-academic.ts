/**
 * Navigation items for teacher, parent, student, university, TVET roles
 */

import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import ClassIcon from "@mui/icons-material/Class";
import DashboardIcon from "@mui/icons-material/Dashboard";
import DescriptionIcon from "@mui/icons-material/Description";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import GroupsIcon from "@mui/icons-material/Groups";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import QuizIcon from "@mui/icons-material/Quiz";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import BuildIcon from "@mui/icons-material/Build";
import HandshakeIcon from "@mui/icons-material/Handshake";
import EngineeringIcon from "@mui/icons-material/Engineering";
import FolderIcon from "@mui/icons-material/Folder";

import type { AddItemFn, CanAccessRouteFn } from "./types";
import { NAV_OPERATION_BINDINGS } from "@/components/navigation/capability-projection/navOperationBindings";

// Aliases for backward compatibility
const FolderKanban = FolderIcon;

export function addAcademicNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  // The grant-only teacher cannot open the legacy home, which calls no
  // first-school handler. Offer the configured journey independently, with
  // its explicit operation sourced from the same registry as deep-link routing.
  if (canAccessRoute("/teacher/attendance/configured")) {
    addItem({
      label: "Mark Attendance",
      href: "/teacher/attendance/configured",
      icon: EventAvailableIcon,
      operationId: NAV_OPERATION_BINDINGS['/teacher/attendance/configured'],
    });
  }

  // Versioned draft entry is separate from the unbound legacy teacher home.
  if (canAccessRoute("/grades/class-entry")) {
    addItem({
      label: "Grade Entry",
      href: "/grades/class-entry",
      icon: DescriptionIcon,
      operationId: NAV_OPERATION_BINDINGS['/grades/class-entry'],
    });
  }

  // FR-021: the publication and approval lists live on the Grades Manager; a
  // grant-only administrator reaches it here, never by a typed address.
  if (canAccessRoute("/grades/manager")) {
    addItem({
      label: "Grades",
      href: "/grades/manager",
      icon: MenuBookIcon,
      operationId: NAV_OPERATION_BINDINGS['/grades/manager'],
    });
  }

  // Feature 01 FR-020: the mean score report, opened by a BP-REPORT-VIEW-001
  // grant through the report projection binding.
  if (canAccessRoute("/principal/reports/projections/assessment-mean-scores")) {
    addItem({
      label: "Mean Scores",
      href: "/principal/reports/projections/assessment-mean-scores",
      icon: BarChartIcon,
      operationId: NAV_OPERATION_BINDINGS['/principal/reports/projections/assessment-mean-scores'],
    });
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
      label: "Define Assessment",
      href: "/academic/assessment-definitions",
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
    // Feature-01 FR-014: no guardian grades screen exists in the first profile,
    // so there is no navigation entry to it (matrix X-01).
    addItem({
      label: "Attendance",
      href: "/parent/child-attendance",
      icon: AssignmentTurnedInIcon,
    });
    addItem({ label: "Fees", href: "/parent/child-fees", icon: AttachMoneyIcon, operationId: "BP-GUARDIAN-CHILD-FEES-READ-001" });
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
    addItem({ label: "Fees", href: "/student/fees", icon: AttachMoneyIcon, operationId: "BP-LEARNER-OWN-FEES-READ-001" });
    addItem({
      label: "Announcements",
      href: "/student/announcements",
      icon: ChatIcon,
    });
    if (canAccessRoute("/student/thesis")) {
      addItem({ label: "Thesis", href: "/student/thesis", icon: DescriptionIcon });
    }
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

  // DVC (University)
  if (canAccessRoute("/university/dvc/dashboard")) {
    addItem({
      label: "DVC Academic",
      href: "/university/dvc/dashboard",
      icon: AccountBalanceIcon,
    });
  }
}
