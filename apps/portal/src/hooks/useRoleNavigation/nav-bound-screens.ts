/**
 * Feature 41 FR-010.a: entries for bound screens that no role block lists.
 *
 * Each entry is a candidate only. The sidebar keeps it when the screen's
 * existing NAV_OPERATION_BINDINGS id is admitted (filterNavigation), so no role
 * label opens or hides it and no binding is added here.
 */
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import AddBusinessIcon from "@mui/icons-material/AddBusiness";
import AssessmentIcon from "@mui/icons-material/Assessment";
import DomainIcon from "@mui/icons-material/Domain";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BedtimeIcon from "@mui/icons-material/Bedtime";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import EditNoteIcon from "@mui/icons-material/EditNote";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import ForwardToInboxIcon from "@mui/icons-material/ForwardToInbox";
import GradingIcon from "@mui/icons-material/Grading";
import GroupsIcon from "@mui/icons-material/Groups";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import LayersIcon from "@mui/icons-material/Layers";
import ListAltIcon from "@mui/icons-material/ListAlt";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import RuleIcon from "@mui/icons-material/Rule";
import SummarizeIcon from "@mui/icons-material/Summarize";
import UndoIcon from "@mui/icons-material/Undo";

import type { AddItemFn, CanAccessRouteFn, NavItem } from "./types";

const BOUND_SCREENS: readonly NavItem[] = [
  { label: "Academic Calendar", href: "/academic/calendar-versions", icon: CalendarMonthIcon },
  { label: "Class Levels", href: "/settings/locale-policy/level-structures", icon: LayersIcon },
  { label: "Subject Versions", href: "/settings/locale-policy/subjects", icon: MenuBookIcon },
  // Listed once: an administrator's dashboard block adds "Classes" first.
  { label: "Classes", href: "/admin/classes", icon: GroupsIcon },
  { label: "Classes and Cohorts", href: "/academic/cohort-versions", icon: GroupsIcon },
  { label: "Teaching Assignments", href: "/academic/staff-assignments", icon: AssignmentIndIcon },
  { label: "Students", href: "/students", icon: PeopleIcon },
  { label: "Add Learner", href: "/students/onboard", icon: HowToRegIcon },
  { label: "Grading Policy", href: "/academic/assessment-policies", icon: GradingIcon },
  { label: "Assessment Definitions", href: "/academic/assessment-definitions", icon: AssignmentTurnedInIcon },
  { label: "Grades", href: "/grades/manager", icon: MenuBookIcon },
  { label: "Attendance Policy", href: "/attendance/policy", icon: EventAvailableIcon },
  { label: "Staff Invitations", href: "/identity/invitations", icon: PersonAddIcon },
  { label: "Fee Items", href: "/finance/collection/fee-items", icon: ListAltIcon },
  { label: "Fee Drafts", href: "/finance/collection/fee-drafts", icon: EditNoteIcon },
  { label: "Issue Fees", href: "/finance/collection/issue", icon: ReceiptLongIcon },
  { label: "Record Settlement", href: "/finance/adjustments/settlements/new", icon: PointOfSaleIcon },
  { label: "Reversals", href: "/finance/collection/reversals", icon: UndoIcon },
  { label: "Finance Corrections", href: "/finance/adjustments/corrections", icon: RuleIcon },
  { label: "Ledger Reports", href: "/finance/adjustments/reports", icon: SummarizeIcon },
  { label: "Approve Corrections", href: "/finance/adjustments/corrections/approvals", icon: FactCheckIcon },
  { label: "Finance Reports", href: "/finance/reports", icon: AssessmentIcon },
  { label: "School Audiences", href: "/communication/audiences", icon: GroupsIcon },
  { label: "Quiet Hours", href: "/communication/quiet-hours", icon: BedtimeIcon },
  { label: "Audit Search", href: "/admin/audit-search", icon: ManageSearchIcon },
  { label: "Learner Records", href: "/records/learners", icon: AssignmentTurnedInIcon },
  { label: "Staff Records", href: "/records/staff", icon: GroupsIcon },
  { label: "Participation Indicators", href: "/records/participation-indicators", icon: AssessmentIcon },
  { label: "Tenant Provisioning", href: "/platform-admin/tenants/provisioning", icon: AddBusinessIcon },
  { label: "Administrator Invitations", href: "/platform-admin/administrator-invitations", icon: ForwardToInboxIcon },
  { label: "Operator Signals", href: "/platform-admin/signals", icon: MonitorHeartIcon },
  { label: "Incident Review", href: "/security/incidents", icon: FactCheckIcon },
  { label: "Visitor Entry Procedures", href: "/security/entry-procedures", icon: ListAltIcon },
  { label: "Security Retention Policies", href: "/security/retention-policies", icon: EditNoteIcon },
  { label: "Security Round Appointments", href: "/security/round-appointments", icon: AssignmentIndIcon },
  // operator claims and signals
  { label: "Tenant claims", href: "/platform-admin/tenant-claims", icon: ManageSearchIcon },
  { label: "Check claims", href: "/platform-admin/check-claims", icon: FactCheckIcon },
  { label: "Record budget", href: "/platform-admin/record-budget", icon: AssessmentIcon },
  { label: "Submit locale", href: "/platform-admin/submit-locale", icon: EditNoteIcon },
  { label: "Admit locale", href: "/platform-admin/admit-locale", icon: FactCheckIcon },
  { label: "Draft inventory", href: "/platform-admin/draft-inventory", icon: EditNoteIcon },
  { label: "Approve inventory", href: "/platform-admin/approve-inventory", icon: FactCheckIcon },
  // FR-009e: the tenant owner's screens, shown only to the live owner of record.
  { label: "School records", href: "/owner/schools/topology", icon: AccountBalanceIcon },
  { label: "Web address", href: "/owner/settings/domain", icon: DomainIcon },
  { label: "Custom domain", href: "/owner/settings/custom-domain", icon: DomainIcon },
  { label: "Service history", href: "/owner/settings/lifecycle", icon: ListAltIcon },
  { label: "Cancel service", href: "/owner/settings/cancellation", icon: UndoIcon },
  { label: "Job Requisitions", href: "/portal/staff/recruitment/requisitions", icon: EditNoteIcon },
  { label: "Job Applications", href: "/portal/staff/recruitment/applications", icon: ListAltIcon },
  { label: "Interview Scorecards", href: "/portal/staff/recruitment/interviews", icon: GradingIcon },
  { label: "Hiring Decisions", href: "/portal/staff/recruitment/decisions", icon: FactCheckIcon },
  { label: "Job Offers", href: "/portal/staff/recruitment/offers", icon: ForwardToInboxIcon },
  { label: "Hiring Conversion", href: "/portal/staff/recruitment/conversion", icon: PersonAddIcon },
];

export function addBoundScreenNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  for (const item of BOUND_SCREENS) {
    if (canAccessRoute(item.href)) addItem(item);
  }
}
