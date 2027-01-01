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
import EscalatorWarningIcon from "@mui/icons-material/EscalatorWarning";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BedtimeIcon from "@mui/icons-material/Bedtime";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import EditNoteIcon from "@mui/icons-material/EditNote";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import GavelIcon from "@mui/icons-material/Gavel";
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
import WarningAmberIcon from "@mui/icons-material/WarningAmber";

import type { AddItemFn, CanAccessRouteFn, NavItem } from "./types";

const BOUND_SCREENS: readonly NavItem[] = [
  { label: "Funds", href: "/finance/funds", icon: AccountBalanceIcon },
  { label: "Contribution links", href: "/finance/contribution-links", icon: ReceiptLongIcon },
  { label: "Core Subjects", href: "/admin/core-subjects", icon: MenuBookIcon },
  { label: "Progression Policy", href: "/admin/progression-policy", icon: GradingIcon },
  { label: "Academic Calendar", href: "/academic/calendar-versions", icon: CalendarMonthIcon },
  { label: "Class Levels", href: "/settings/locale-policy/level-structures", icon: LayersIcon },
  { label: "School schema variants", href: "/settings/locale-policy/schema-variants", icon: ListAltIcon },
  { label: "Subject Versions", href: "/settings/locale-policy/subjects", icon: MenuBookIcon },
  // Listed once: an administrator's dashboard block adds "Classes" first.
  { label: "Classes", href: "/admin/classes", icon: GroupsIcon },
  { label: "Grade Levels", href: "/admin/grade-levels", icon: LayersIcon },
  { label: "Classes and Cohorts", href: "/academic/cohort-versions", icon: GroupsIcon },
  { label: "Subject option groups", href: "/academic/options", icon: GroupsIcon },
  { label: "Learner subject choices", href: "/academic/selections", icon: GroupsIcon },
  { label: "My safety measures", href: "/admin/conduct/my-safety-measures", icon: GavelIcon, operationId: "conduct.measure_responsibility.own_list" },
  { label: "My subject choices", href: "/student/subject-options", icon: GroupsIcon, operationId: "academic.options.mine" },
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
  { label: "Payments", href: "/finance/payments", icon: ReceiptLongIcon },
  { label: "Reversals", href: "/finance/collection/reversals", icon: UndoIcon },
  { label: "Finance Corrections", href: "/finance/adjustments/corrections", icon: RuleIcon },
  { label: "Ledger Reports", href: "/finance/adjustments/reports", icon: SummarizeIcon },
  { label: "Suppliers", href: "/finance/suppliers", icon: ListAltIcon },
  { label: "Purchase requests", href: "/finance/purchases", icon: ListAltIcon },
  { label: "Approve Corrections", href: "/finance/adjustments/corrections/approvals", icon: FactCheckIcon },
  { label: "Finance Reports", href: "/finance/reports", icon: AssessmentIcon },
  { label: "Payment Status", href: "/finance/payment-status", icon: PointOfSaleIcon },
  { label: "Employment Status", href: "/employment/current-transition", icon: FactCheckIcon },
  { label: "School Audiences", href: "/communication/audiences", icon: GroupsIcon },
  { label: "Quiet Hours", href: "/communication/quiet-hours", icon: BedtimeIcon },
  { label: "Recipient Links", href: "/communication/recipient-links", icon: GroupsIcon },
  { label: "Audit Search", href: "/admin/audit-search", icon: ManageSearchIcon },
  { label: "Course catalogue", href: "/university/course-catalogue", icon: MenuBookIcon },
  { label: "Academic structure", href: "/university/academic-structure", icon: MenuBookIcon },
  { label: "Provider Callbacks", href: "/admin/integrations/callbacks", icon: ReceiptLongIcon },
  { label: "Employment Records", href: "/hr/employment-records", icon: AssignmentIndIcon },
  { label: "Learner Records", href: "/records/learners", icon: AssignmentTurnedInIcon },
  { label: "Learning access", href: "/records/learning-access", icon: AssignmentTurnedInIcon },
  { label: "Registration rules", href: "/tertiary/registration-rules", icon: AccountBalanceIcon },
  { label: "Online learning reviews", href: "/records/lms-governance", icon: AssignmentTurnedInIcon },
  { label: "File evidence holds", href: "/records/evidence-holds", icon: AssignmentTurnedInIcon },
  { label: "Research catalogue", href: "/university/research-catalogue", icon: FactCheckIcon },
  { label: "Staff Records", href: "/records/staff", icon: GroupsIcon },
  { label: "Discussion and quiz records", href: "/lms/governed-records", icon: EditNoteIcon },
  { label: "Participation Indicators", href: "/records/participation-indicators", icon: AssessmentIcon },
  { label: "Tenant Provisioning", href: "/platform-admin/tenants/provisioning", icon: AddBusinessIcon },
  { label: "Feature catalogue", href: "/platform-admin/feature-catalogue", icon: ListAltIcon },
  { label: "Plan features", href: "/platform-admin/plan-features", icon: ListAltIcon },
  { label: "Duty rules", href: "/platform-admin/duty-rules", icon: RuleIcon },
  { label: "Duty rules", href: "/admin/duty-rules", icon: RuleIcon },
  { label: "Administrator Invitations", href: "/platform-admin/administrator-invitations", icon: ForwardToInboxIcon },
  { label: "Operator Signals", href: "/platform-admin/signals", icon: MonitorHeartIcon },
  // Feature 38 FR-015.b: the named handover-authority grant.
  { label: "Handover Authorities", href: "/transport/handover-authorities", icon: EscalatorWarningIcon },
  { label: "Incident Review", href: "/security/incidents", icon: FactCheckIcon },
  { label: "Research Policies", href: "/university/governance/research", icon: GavelIcon },
  { label: "Research Decisions", href: "/university/governance/research-decisions", icon: GavelIcon },
  { label: "Research Supervisors", href: "/university/governance/research-supervisors", icon: GavelIcon },
  // operator claims and signals
  { label: "Tenant claims", href: "/platform-admin/tenant-claims", icon: ManageSearchIcon },
  { label: "Check claims", href: "/platform-admin/check-claims", icon: FactCheckIcon },
  { label: "Record budget", href: "/platform-admin/record-budget", icon: AssessmentIcon },
  { label: "Submit locale", href: "/platform-admin/submit-locale", icon: EditNoteIcon },
  { label: "Admit locale", href: "/platform-admin/admit-locale", icon: FactCheckIcon },
  { label: "Draft inventory", href: "/platform-admin/draft-inventory", icon: EditNoteIcon },
  { label: "Webhook retention", href: "/platform-admin/webhook-retention", icon: EditNoteIcon },
  { label: "Job retention", href: "/platform-admin/job-retention", icon: EditNoteIcon },
  { label: "Approve inventory", href: "/platform-admin/approve-inventory", icon: FactCheckIcon },
  { label: "Cohort members", href: "/platform-admin/cohort-members", icon: ListAltIcon },
  { label: "Cancellation terms", href: "/platform-admin/cancellation-terms", icon: RuleIcon },
  { label: "Platform Performance", href: "/platform-admin/performance", icon: MonitorHeartIcon },
  // P5-44: institution set-up and country profile screens.
  { label: "Country profiles", href: "/platform-admin/country-profiles", icon: AccountBalanceIcon },
  { label: "Institutions", href: "/organization/institutions", icon: DomainIcon },
  { label: "Country Settings", href: "/settings/country", icon: AccountBalanceIcon },
  { label: "Locale Settings", href: "/settings/locale", icon: ListAltIcon },
  // FR-009e: the tenant owner's screens, shown only to the live owner of record.
  { label: "School records", href: "/owner/schools/topology", icon: AccountBalanceIcon },
  { label: "School types", href: "/owner/schools/institution-type", icon: AccountBalanceIcon },
  { label: "Billing", href: "/owner/billing", icon: ReceiptLongIcon },
  { label: "Subscription standing", href: "/settings/billing/standing", icon: ReceiptLongIcon },
  { label: "Web address", href: "/owner/settings/domain", icon: DomainIcon },
  { label: "Custom domain", href: "/owner/settings/custom-domain", icon: DomainIcon },
  { label: "Service history", href: "/owner/settings/lifecycle", icon: ListAltIcon },
  { label: "Cancel service", href: "/owner/settings/cancellation", icon: UndoIcon },
  { label: "Academic periods", href: "/tertiary/academic-periods", icon: CalendarMonthIcon },
  { label: "Programme enrolments", href: "/tertiary/enrolments", icon: AssignmentIndIcon },
  // J160: shown only to a person holding one of the authority rule capabilities.
  { label: "Authority rules", href: "/tvet/authority-rules", icon: RuleIcon },
  { label: "Work-Order Types", href: "/security/work-order-types", icon: ListAltIcon },
  { label: "Site Safety", href: "/security/site-safety", icon: FactCheckIcon },
  { label: "Entry Procedures", href: "/security/entry-procedures", icon: ListAltIcon },
  { label: "Round Assignments", href: "/security/round-appointments", icon: ListAltIcon },
  { label: "Record a Round", href: "/security/record-round", icon: FactCheckIcon },
  { label: "Retention Policies", href: "/security/retention-policies", icon: ListAltIcon },
  { label: "Moderation", href: "/communication/moderation", icon: GavelIcon },
  { label: "Emergency Console", href: "/communication/emergency", icon: WarningAmberIcon },
  { label: "Recruitment Policy", href: "/portal/staff/recruitment/policies", icon: ListAltIcon },
  { label: "Job Requisitions", href: "/portal/staff/recruitment/requisitions", icon: EditNoteIcon },
  { label: "Job Applications", href: "/portal/staff/recruitment/applications", icon: ListAltIcon },
  { label: "Interview Scorecards", href: "/portal/staff/recruitment/interviews", icon: GradingIcon },
  { label: "Hiring Decisions", href: "/portal/staff/recruitment/decisions", icon: FactCheckIcon },
  { label: "Job Offers", href: "/portal/staff/recruitment/offers", icon: ForwardToInboxIcon },
  { label: "Hiring Conversion", href: "/portal/staff/recruitment/conversion", icon: PersonAddIcon },
  // Feature 60: shown only to the person the school named for the family.
  { label: "Conduct Access Grants", href: "/admin/conduct/purpose-grants", icon: GavelIcon },
  { label: "Conduct Safety Authority", href: "/admin/conduct/safety-assignments", icon: GavelIcon },
  { label: "Conduct Policy", href: "/admin/conduct/policy", icon: GavelIcon },
];

export function addBoundScreenNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  for (const item of BOUND_SCREENS) {
    if (canAccessRoute(item.href)) addItem(item);
  }
}
