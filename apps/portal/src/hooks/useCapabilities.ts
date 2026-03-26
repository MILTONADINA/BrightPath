/**
 * Capabilities Hook
 * Maps roles to allowed routes, features, and actions
 * Single source of truth for role-based UI visibility
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "./useEntitlements";

export interface Capability {
  route?: string;
  feature?: string;
  action?: string;
}

interface RoleCapabilities {
  routes: string[];
  features: string[];
  actions: string[];
}

const ROLE_CAPABILITIES: Record<string, RoleCapabilities> = {
  platform_admin: {
    routes: [
      '/platform-admin',
      '/platform-admin/dashboard',
      '/platform-admin/tenants',
      '/platform-admin/subscriptions',
      '/platform-admin/transfers',
      '/platform-admin/presets',
      '/platform-admin/feature-flags',
      '/platform-admin/deployments',
      '/platform-admin/audit-logs',
      '/platform-admin/payment-settings',
      '/platform-admin/rate-limits',
      '/platform-admin/maintenance',
      '/platform-admin/announcements',
    ],
    features: ['manage_tenants', 'manage_subscriptions', 'manage_platform_settings', 'view_all_data', 'manage_feature_flags'],
    actions: ['create_tenant', 'edit_tenant', 'suspend_tenant', 'manage_plans', 'view_audit_logs', 'impersonate_support'],
  },
  // Vendor role: Financial/subscription metrics ONLY, no school data access
  vendor: {
    routes: [
      '/vendor',
      '/vendor/dashboard',
      '/platform-admin/subscriptions',
      '/platform-admin/transfers',
    ],
    features: ['view_subscription_metrics', 'view_financial_reports'],
    actions: ['view_subscriptions', 'view_transfers', 'export_financial_data'],
  },
  // school_owner: AuthContext normalizes this to 'owner'.
  // This entry is a safety net for edge cases (e.g., cached un-normalized roles).
  // Keep in sync with the 'owner' entry below.
  school_owner: {
    routes: ['/owner', '/owner/dashboard', '/owner/console', '/owner/schools', '/owner/assign-principals', '/owner/transfer-requests', '/owner/billing', '/owner/settings', '/owner/analytics', '/owner/policies', '/owner/network'],
    features: ['manage_network', 'view_organization_analytics', 'manage_schools', 'assign_principals', 'manage_org_billing'],
    actions: ['add_school', 'assign_principal', 'create_transfer_request', 'view_org_billing', 'manage_org_settings'],
  },
  admin: {
    routes: [
      '/dashboard',
      '/admin/dashboard',
      '/admin/users-roles',
      '/admin/school-settings',
      '/admin/academic-structure',
      '/admin/enrollment',
      '/admin/integrations',
      '/admin/communications-policies',
      '/admin/data-tools',
      '/admin/security',
      // Additional admin routes (previously missing)
      '/admin/transport',
      '/admin/activities',
      '/admin/exams',
      '/admin/disciplinary',
      '/admin/boarding',
      '/admin/assets',
      '/admin/inventory',
      '/admin/courses',
      '/admin/subjects',
      '/admin/impersonation-audit',
      // Finance routes (admin can access all finance)
      '/finance',
      '/finance/dashboard',
      '/finance/fee-profiles',
      '/finance/invoices',
      '/finance/payments',
      '/finance/payments-receipts',
      '/finance/reconciliation',
      '/finance/reports',
      '/finance/reminders',
      '/finance/analytics',
      // Other admin-accessible routes
      '/library',
      '/students',
      '/staff',
      '/departments',
      '/settings',
      '/data-tools',
      '/reports',
      '/analytics',
      '/analytics/advanced',
      '/monitoring',
      '/households',
      '/communication',
      '/calendar',
      '/grades',
      '/exam',
      '/onboarding',
      '/setup-required',
      // Scheduling routes
      '/scheduling',
      '/scheduling/create',
      '/scheduling/advanced',
      // Alumni routes
      '/alumni',
      '/alumni/dashboard',
      // Nurse routes (admin fallback access)
      '/nurse',
      '/nurse/dashboard',
      '/nurse/visits',
      '/nurse/records',
      '/nurse/medical-records',
      '/nurse/clinic-visits',
      // Counselor routes (admin fallback access)
      '/counselor',
      '/counselor/dashboard',
      '/counselor/sessions',
      '/counselor/welfare',
      // HOD routes (admin fallback access)
      '/hod',
      '/hod/dashboard',
      '/hod/department-courses',
      '/hod/department-grades',
      '/hod/department-communications',
      '/hod/delegations',
      '/hod/department-staff',
      // Exam routes (admin fallback access)
      '/exam/dashboard',
      '/exam/assessments-manager',
      '/exam/completeness',
      '/exam/timetable',
      '/exam/reports',
      '/exam/publish',
      '/exams/invigilation',
      // Misc routes (from misc-routes.spec.ts)
      '/houses',
      '/clinic',
      '/messaging',
      '/messaging/conversations',
      '/org',
      '/org/dashboard',
      '/help',
      '/terms',
      '/platform',
      '/platform/plans',
      '/hr',
      '/admin/classes',
      '/attendance',
    ],
    features: ['manage_students', 'manage_staff', 'manage_structure', 'manage_settings', 'manage_users_roles', 'manage_integrations', 'bulk_import_export', 'manage_finance', 'view_all_data'],
    actions: ['create_student', 'create_staff', 'edit_structure', 'configure_settings', 'invite_users', 'assign_roles', 'configure_integrations', 'bulk_import', 'bulk_export', 'create_invoice', 'record_payment'],
  },
  school_admin: {
    routes: [
      '/dashboard',
      '/admin/dashboard',
      '/admin/users-roles',
      '/admin/school-settings',
      '/admin/academic-structure',
      '/admin/enrollment',
      '/admin/integrations',
      '/admin/communications-policies',
      '/admin/data-tools',
      '/admin/security',
      // Additional admin routes
      '/admin/transport',
      '/admin/activities',
      '/admin/exams',
      '/admin/disciplinary',
      '/admin/boarding',
      '/admin/assets',
      '/admin/inventory',
      '/admin/courses',
      '/admin/subjects',
      '/admin/impersonation-audit',
      // Finance routes
      '/finance',
      '/finance/dashboard',
      '/finance/fee-profiles',
      '/finance/invoices',
      '/finance/payments',
      '/finance/payments-receipts',
      '/finance/reconciliation',
      '/finance/reports',
      // Other routes
      '/library',
      '/students',
      '/staff',
      '/departments',
      '/settings',
      '/data-tools',
      '/reports',
      '/analytics',
      '/analytics/advanced',
      '/monitoring',
      '/households',
      '/communication',
      '/calendar',
      '/grades',
      '/exam',
      '/onboarding',
      '/setup-required',
      // Scheduling routes
      '/scheduling',
      '/scheduling/create',
      '/scheduling/advanced',
      // Alumni routes
      '/alumni',
      '/alumni/dashboard',
      // Nurse routes (admin fallback access)
      '/nurse',
      '/nurse/dashboard',
      '/nurse/visits',
      '/nurse/records',
      '/nurse/medical-records',
      '/nurse/clinic-visits',
      // Counselor routes (admin fallback access)
      '/counselor',
      '/counselor/dashboard',
      '/counselor/sessions',
      '/counselor/welfare',
      // HOD routes (admin fallback access)
      '/hod',
      '/hod/dashboard',
      '/hod/department-courses',
      '/hod/department-grades',
      '/hod/department-communications',
      '/hod/delegations',
      '/hod/department-staff',
      // Exam routes (admin fallback access)
      '/exam/dashboard',
      '/exam/assessments-manager',
      '/exam/completeness',
      '/exam/timetable',
      '/exam/reports',
      '/exam/publish',
      '/exams/invigilation',
      // Misc routes (from misc-routes.spec.ts)
      '/houses',
      '/clinic',
      '/messaging',
      '/messaging/conversations',
      '/org',
      '/org/dashboard',
      '/help',
      '/terms',
      '/platform',
      '/platform/plans',
      '/hr',
      '/admin/classes',
      '/attendance',
    ],
    features: ['manage_students', 'manage_staff', 'manage_structure', 'manage_settings', 'manage_users_roles', 'manage_integrations', 'bulk_import_export', 'manage_finance'],
    actions: ['create_student', 'create_staff', 'edit_structure', 'configure_settings', 'invite_users', 'assign_roles', 'configure_integrations', 'bulk_import', 'bulk_export', 'create_invoice', 'record_payment'],
  },
  principal: {
    routes: [
      '/dashboard',
      '/principal/dashboard',
      '/principal/approvals',
      '/principal/grade-release',
      '/principal/broadcast',
      '/principal/reports',
      '/principal/hod-audit',
      '/principal/courses',
      '/reports',
      '/analytics',
    ],
    features: ['view_all_school_data', 'approve_assessments', 'release_grades', 'send_school_broadcasts', 'view_school_analytics'],
    actions: ['approve_assessment', 'release_grades', 'send_school_announcement', 'view_attendance_trends', 'view_grade_distributions'],
  },
  exam_officer: {
    routes: [
      '/dashboard',
      '/exam/dashboard',
      '/exam/assessments-manager',
      '/exam/completeness',
      '/exam/timetable',
      '/exam/reports',
    ],
    features: ['manage_assessments', 'verify_exams', 'view_completeness', 'manage_exam_schedule'],
    actions: ['create_assessment', 'verify_exam', 'check_completeness', 'build_exam_schedule'],
  },
  hod: {
    routes: [
      '/dashboard',
      '/hod/dashboard',
      '/hod/department-courses',
      '/hod/department-grades',
      '/hod/department-communications',
      '/hod/delegations',
      '/hod/department-staff',
    ],
    features: ['manage_department', 'verify_department_grades', 'view_department_analytics', 'message_department'],
    actions: ['verify_department_grades', 'manage_department_staff', 'message_department_staff', 'message_department_parents'],
  },
  nurse: {
    routes: [
      '/nurse/dashboard',
      '/nurse/records',
      '/nurse/visits',
      '/nurse/medical-records',
      '/nurse/clinic-visits',
    ],
    features: ['manage_medical_records', 'view_all_students'],
    actions: ['create_medical_record', 'update_medical_record', 'delete_medical_record', 'view_medical_records'],
  },
  counselor: {
    routes: [
      '/counselor/dashboard',
      '/counselor/sessions',
      '/counselor/welfare',
    ],
    features: ['manage_counseling', 'view_all_students', 'manage_welfare'],
    actions: ['create_session', 'update_session', 'create_welfare_record', 'update_welfare_record'],
  },
  finance: {
    routes: [
      '/dashboard',
      '/finance/dashboard',
      '/finance/fee-profiles',
      '/finance/invoices',
      '/finance/payments-receipts',
      '/finance/reconciliation',
      '/finance/reports',
    ],
    features: ['manage_finance', 'create_invoices', 'record_payments', 'reconcile_payments', 'view_finance_reports'],
    actions: ['create_invoice', 'bulk_create_invoices', 'record_payment', 'generate_receipt', 'reconcile_mpesa', 'export_statements'],
  },
  teacher: {
    routes: [
      '/dashboard',
      '/teacher/home',
      '/teacher/my-classes',
      '/teacher/attendance',
      '/teacher/assessments',
      '/teacher/grade-entry',
      '/teacher/materials',
      '/teacher/courses',
      '/teacher/timetable',
      '/teacher/messages',
      '/teacher/analytics',
    ],
    features: ['mark_attendance', 'enter_grades', 'upload_materials', 'create_assessments', 'message_own_students'],
    actions: ['take_attendance', 'submit_grades', 'upload_material', 'create_assessment', 'message_students', 'message_parents'],
  },
  parent: {
    routes: [
      '/dashboard',
      '/parent/home',
      '/parent/child-grades',
      '/parent/child-attendance',
      '/parent/child-fees',
      '/parent/child-assignments',
      '/parent/consent',
      '/parent/messages',
      '/parent/profile',
    ],
    features: ['view_children_data', 'pay_fees', 'message_teacher'],
    actions: ['view_child_grades', 'view_child_attendance', 'pay_fees', 'download_statements', 'message_teacher', 'message_principal'],
  },
  student: {
    routes: [
      '/dashboard',
      '/student/home',
      '/student/grades',
      '/student/attendance',
      '/student/timetable',
      '/student/materials',
      '/student/fees',
      '/student/announcements',
    ],
    features: ['view_own_data', 'view_materials', 'view_own_fees'],
    actions: ['view_grades', 'view_attendance', 'view_timetable', 'download_materials', 'view_fees', 'pay_fees'],
  },

  // University Roles
  vice_chancellor: {
    routes: [
      '/dashboard',
      '/university/vc/dashboard',
      '/university/dean/dashboard',
      '/university/registrar/dashboard',
      '/university/lecturer/dashboard',
      '/university/department-chair/dashboard',
      '/reports',
      '/analytics',
    ],
    features: ['view_all_university_data', 'manage_faculties', 'manage_university_staff', 'view_university_analytics'],
    actions: ['approve_faculty_decisions', 'manage_deans', 'view_all_reports', 'broadcast_announcements'],
  },
  dean: {
    routes: [
      '/dashboard',
      '/university/dean/dashboard',
      '/university/lecturer/dashboard',
      '/university/department-chair/dashboard',
      '/reports',
    ],
    features: ['manage_faculty', 'view_faculty_data', 'approve_courses', 'manage_department_chairs'],
    actions: ['approve_courses', 'manage_lecturers', 'view_faculty_reports', 'approve_grades'],
  },
  lecturer: {
    routes: [
      '/dashboard',
      '/university/lecturer/dashboard',
    ],
    features: ['manage_courses', 'enter_grades', 'manage_course_materials', 'view_student_roster'],
    actions: ['create_assessment', 'enter_grades', 'upload_materials', 'mark_attendance'],
  },
  registrar: {
    routes: [
      '/dashboard',
      '/university/registrar/dashboard',
    ],
    features: ['manage_student_records', 'manage_admissions', 'process_transcripts', 'manage_graduation'],
    actions: ['admit_student', 'create_transcript', 'manage_enrollment', 'generate_reports'],
  },
  department_chair: {
    routes: [
      '/dashboard',
      '/university/department-chair/dashboard',
      '/university/lecturer/dashboard',
    ],
    features: ['manage_department', 'assign_courses', 'manage_staff_schedule', 'view_department_analytics'],
    actions: ['assign_instructor', 'create_section', 'view_course_reports', 'manage_curriculum'],
  },

  // TVET Roles
  tvet_principal: {
    routes: [
      '/dashboard',
      '/tvet/principal/dashboard',
      '/tvet/instructor/dashboard',
      '/tvet/liaison/dashboard',
      '/tvet/hod/dashboard',
      '/tvet/workshop/dashboard',
      '/reports',
      '/analytics',
    ],
    features: ['view_all_tvet_data', 'manage_trades', 'manage_industry_partners', 'view_tvet_analytics'],
    actions: ['approve_placements', 'manage_instructors', 'view_all_reports', 'broadcast_announcements'],
  },
  tvet_instructor: {
    routes: [
      '/dashboard',
      '/tvet/instructor/dashboard',
    ],
    features: ['manage_competency_units', 'assess_students', 'review_logbooks', 'manage_workshop'],
    actions: ['create_assessment', 'assess_competency', 'review_logbook', 'mark_attendance'],
  },
  industrial_liaison: {
    routes: [
      '/dashboard',
      '/tvet/liaison/dashboard',
    ],
    features: ['manage_industry_partners', 'manage_placements', 'track_mous', 'collect_feedback'],
    actions: ['add_partner', 'create_placement', 'manage_mou', 'send_partner_reports'],
  },
  tvet_hod: {
    routes: [
      '/dashboard',
      '/tvet/hod/dashboard',
      '/tvet/instructor/dashboard',
    ],
    features: ['manage_trade_department', 'assign_units', 'view_trade_analytics', 'manage_instructors'],
    actions: ['assign_instructor', 'create_unit', 'view_trade_reports', 'manage_curriculum'],
  },
  workshop_supervisor: {
    routes: [
      '/dashboard',
      '/tvet/workshop/dashboard',
    ],
    features: ['manage_equipment', 'track_maintenance', 'manage_safety', 'view_usage_logs'],
    actions: ['log_maintenance', 'update_equipment_status', 'submit_safety_check', 'checkout_equipment'],
  },

  // Support Staff Roles
  security_officer: {
    routes: [
      '/dashboard',
      '/security/dashboard',
    ],
    features: ['manage_visitors', 'approve_gate_passes', 'track_incidents', 'manage_patrols'],
    actions: ['check_in_visitor', 'check_out_visitor', 'approve_pass', 'report_incident', 'start_patrol'],
  },
  matron: {
    routes: [
      '/dashboard',
      '/matron/dashboard',
    ],
    features: ['manage_dormitories', 'manage_welfare', 'view_boarding_students', 'manage_boarding_schedule'],
    actions: ['report_welfare_issue', 'resolve_welfare_issue', 'conduct_roll_call', 'manage_dormitory'],
  },
  warden: {
    routes: [
      '/dashboard',
      '/warden/dashboard',
    ],
    features: ['manage_hostels', 'allocate_students', 'track_attendance', 'manage_hostel_reports'],
    actions: ['approve_allocation', 'reject_allocation', 'conduct_roll_call', 'generate_report'],
  },

  // University DVC Role
  dvc: {
    routes: [
      '/dashboard',
      '/university/dvc/dashboard',
      '/university/vc/dashboard',
      '/university/dean/dashboard',
      '/reports',
      '/analytics',
    ],
    features: ['view_all_academic_data', 'manage_research', 'manage_thesis', 'view_quality_metrics'],
    actions: ['approve_thesis', 'review_research', 'generate_academic_reports', 'set_quality_standards'],
  },
  librarian: {
    routes: [
      '/dashboard',
      '/librarian/dashboard',
      '/library',
    ],
    features: ['manage_library', 'manage_catalog', 'process_loans', 'view_library_reports'],
    actions: ['add_book', 'issue_book', 'return_book', 'send_overdue_reminder', 'generate_report'],
  },
  bursar: {
    routes: [
      '/dashboard',
      '/bursar/dashboard',
      '/finance/dashboard',
      '/finance/invoices',
      '/finance/payments-receipts',
    ],
    features: ['manage_fees', 'process_payments', 'view_financial_reports', 'manage_outstanding'],
    actions: ['record_payment', 'issue_invoice', 'send_reminder', 'generate_statement', 'reconcile'],
  },
  alumni_officer: {
    routes: [
      '/dashboard',
      '/alumni/dashboard',
    ],
    features: ['manage_alumni', 'manage_events', 'track_donations', 'manage_outreach'],
    actions: ['add_alumni', 'create_event', 'record_donation', 'send_newsletter'],
  },
  sports_coach: {
    routes: [
      '/dashboard',
      '/sports/dashboard',
    ],
    features: ['manage_teams', 'schedule_events', 'track_results', 'manage_training'],
    actions: ['create_team', 'schedule_match', 'record_result', 'manage_roster'],
  },
  lab_technician: {
    routes: [
      '/dashboard',
      '/lab/dashboard',
    ],
    features: ['manage_equipment', 'schedule_maintenance', 'manage_inventory', 'track_safety'],
    actions: ['update_equipment_status', 'schedule_maintenance', 'complete_maintenance', 'update_inventory'],
  },
  transport_officer: {
    routes: [
      '/dashboard',
      '/transport/dashboard',
    ],
    features: ['manage_fleet', 'manage_routes', 'schedule_trips', 'track_fuel'],
    actions: ['schedule_trip', 'update_trip_status', 'log_fuel', 'manage_vehicle'],
  },
  procurement_officer: {
    routes: [
      '/dashboard',
      '/procurement/dashboard',
    ],
    features: ['manage_requisitions', 'manage_purchase_orders', 'manage_suppliers', 'view_analytics'],
    actions: ['create_requisition', 'approve_requisition', 'create_po', 'manage_vendor'],
  },
  maintenance_officer: {
    routes: [
      '/dashboard',
      '/maintenance/dashboard',
    ],
    features: ['manage_work_orders', 'manage_facilities', 'schedule_maintenance', 'manage_supplies'],
    actions: ['create_work_order', 'update_status', 'complete_work_order', 'manage_facility'],
  },
  catering_manager: {
    routes: [
      '/dashboard',
      '/catering/dashboard',
    ],
    features: ['manage_menu', 'manage_inventory', 'track_dietary', 'manage_orders'],
    actions: ['create_menu', 'update_inventory', 'process_order', 'manage_suppliers'],
  },
  it_support: {
    routes: [
      '/dashboard',
      '/it/dashboard',
    ],
    features: ['manage_tickets', 'manage_devices', 'monitor_network', 'manage_security'],
    actions: ['create_ticket', 'resolve_ticket', 'manage_device', 'update_status'],
  },
  store_keeper: {
    routes: [
      '/dashboard',
      '/stores/dashboard',
    ],
    features: ['manage_inventory', 'track_transactions', 'process_requisitions', 'generate_reports'],
    actions: ['stock_in', 'stock_out', 'approve_requisition', 'adjust_inventory'],
  },

  // ============================================
  // MISSING ROLES — Added per rbac-constants.ts
  // ============================================

  // Governance
  owner: { // Alias for school_owner — AuthContext normalizes school_owner→owner
    routes: ['/owner', '/owner/dashboard', '/owner/console', '/owner/schools', '/owner/assign-principals', '/owner/transfer-requests', '/owner/billing', '/owner/settings', '/owner/analytics', '/owner/policies', '/owner/network'],
    features: ['manage_network', 'view_organization_analytics', 'manage_schools', 'assign_principals', 'manage_org_billing'],
    actions: ['add_school', 'assign_principal', 'create_transfer_request', 'view_org_billing', 'manage_org_settings'],
  },
  org_admin: {
    routes: ['/dashboard', '/org', '/org/dashboard', '/owner/schools', '/owner/analytics', '/settings', '/reports', '/analytics'],
    features: ['manage_network', 'view_organization_analytics', 'manage_schools'],
    actions: ['add_school', 'view_org_billing', 'manage_org_settings'],
  },

  // Secondary School Leadership (sub-roles of principal)
  deputy_principal: {
    routes: ['/dashboard', '/principal/dashboard', '/principal/approvals', '/admin/dashboard', '/students', '/staff', '/departments', '/reports', '/analytics', '/communication', '/admin/disciplinary', '/admin/boarding'],
    features: ['view_all_school_data', 'approve_assessments', 'manage_discipline', 'manage_staff'],
    actions: ['approve_assessment', 'view_attendance_trends', 'manage_discipline'],
  },
  deputy_academics: {
    routes: ['/dashboard', '/principal/dashboard', '/principal/grade-release', '/principal/reports', '/admin/academic-structure', '/exam', '/exam/dashboard', '/grades', '/analytics', '/reports', '/scheduling'],
    features: ['view_all_school_data', 'release_grades', 'manage_academic_structure', 'view_school_analytics'],
    actions: ['release_grades', 'manage_timetable', 'view_grade_distributions'],
  },
  director_of_studies: {
    routes: ['/dashboard', '/admin/academic-structure', '/scheduling', '/scheduling/create', '/scheduling/advanced', '/exam', '/exam/dashboard', '/exam/timetable', '/grades', '/analytics', '/reports'],
    features: ['manage_academic_structure', 'manage_timetable', 'view_school_analytics'],
    actions: ['create_timetable', 'manage_exam_schedule', 'view_grade_distributions'],
  },
  senior_master: {
    routes: ['/dashboard', '/admin/disciplinary', '/admin/activities', '/students', '/communication', '/attendance'],
    features: ['manage_discipline', 'manage_activities', 'view_student_welfare'],
    actions: ['create_disciplinary_record', 'manage_activities', 'view_attendance'],
  },

  // Department Management (sub-roles)
  games_master: {
    routes: ['/dashboard', '/admin/activities', '/sports/dashboard'],
    features: ['manage_sports', 'manage_activities', 'schedule_events'],
    actions: ['create_team', 'schedule_match', 'record_result'],
  },
  discipline_master: {
    routes: ['/dashboard', '/admin/disciplinary', '/students'],
    features: ['manage_discipline', 'view_student_records'],
    actions: ['create_disciplinary_record', 'view_student_history'],
  },
  attachment_coordinator: {
    routes: ['/dashboard', '/tvet/liaison/dashboard'],
    features: ['manage_placements', 'track_attachments', 'manage_logbooks'],
    actions: ['create_placement', 'review_logbook', 'send_partner_reports'],
  },

  // Teaching Staff (class_teacher is teacher with class responsibilities)
  class_teacher: {
    routes: ['/dashboard', '/teacher/home', '/teacher/my-classes', '/teacher/attendance', '/teacher/assessments', '/teacher/grade-entry', '/teacher/materials', '/teacher/timetable', '/teacher/messages', '/teacher/analytics', '/students', '/attendance', '/grades'],
    features: ['mark_attendance', 'enter_grades', 'upload_materials', 'create_assessments', 'message_own_students', 'manage_class'],
    actions: ['take_attendance', 'submit_grades', 'upload_material', 'create_assessment', 'message_students', 'message_parents', 'manage_class_records'],
  },

  // University Academic Staff
  deputy_vice_chancellor: { // "dvc" alias
    routes: ['/dashboard', '/university/dvc/dashboard', '/university/vc/dashboard', '/university/dean/dashboard', '/reports', '/analytics'],
    features: ['view_all_academic_data', 'manage_research', 'manage_thesis', 'view_quality_metrics'],
    actions: ['approve_thesis', 'review_research', 'generate_academic_reports', 'set_quality_standards'],
  },
  university_bursar: {
    routes: ['/dashboard', '/finance/dashboard', '/finance/invoices', '/finance/payments-receipts', '/finance/reconciliation', '/finance/reports'],
    features: ['manage_finance', 'create_invoices', 'record_payments', 'reconcile_payments', 'view_finance_reports'],
    actions: ['create_invoice', 'record_payment', 'generate_receipt', 'reconcile', 'export_statements'],
  },
  associate_dean: {
    routes: ['/dashboard', '/university/dean/dashboard', '/university/lecturer/dashboard', '/university/department-chair/dashboard'],
    features: ['manage_faculty', 'view_faculty_data', 'approve_courses'],
    actions: ['approve_courses', 'manage_lecturers', 'view_faculty_reports'],
  },
  program_coordinator: {
    routes: ['/dashboard', '/university/department-chair/dashboard'],
    features: ['manage_program', 'assign_courses', 'view_program_analytics'],
    actions: ['assign_instructor', 'manage_curriculum', 'view_course_reports'],
  },
  professor: {
    routes: ['/dashboard', '/university/lecturer/dashboard', '/reports'],
    features: ['manage_courses', 'enter_grades', 'manage_course_materials', 'view_student_roster', 'supervise_research'],
    actions: ['create_assessment', 'enter_grades', 'upload_materials', 'mark_attendance', 'supervise_thesis'],
  },
  associate_professor: {
    routes: ['/dashboard', '/university/lecturer/dashboard'],
    features: ['manage_courses', 'enter_grades', 'manage_course_materials', 'view_student_roster'],
    actions: ['create_assessment', 'enter_grades', 'upload_materials', 'mark_attendance'],
  },
  senior_lecturer: {
    routes: ['/dashboard', '/university/lecturer/dashboard'],
    features: ['manage_courses', 'enter_grades', 'manage_course_materials', 'view_student_roster'],
    actions: ['create_assessment', 'enter_grades', 'upload_materials', 'mark_attendance'],
  },
  assistant_lecturer: {
    routes: ['/dashboard', '/university/lecturer/dashboard'],
    features: ['enter_grades', 'manage_course_materials', 'view_student_roster'],
    actions: ['enter_grades', 'upload_materials', 'mark_attendance'],
  },
  tutorial_assistant: {
    routes: ['/dashboard', '/university/lecturer/dashboard'],
    features: ['view_student_roster', 'mark_attendance'],
    actions: ['mark_attendance', 'upload_materials'],
  },
  academic_advisor: {
    routes: ['/dashboard', '/university/registrar/dashboard'],
    features: ['view_student_records', 'manage_advising'],
    actions: ['view_student_records', 'create_advising_notes'],
  },
  research_assistant: {
    routes: ['/dashboard', '/university/lecturer/dashboard'],
    features: ['view_research_projects', 'upload_materials'],
    actions: ['upload_materials', 'view_research_data'],
  },

  // TVET additional roles
  tvet_deputy: {
    routes: ['/dashboard', '/tvet/principal/dashboard', '/tvet/instructor/dashboard', '/tvet/hod/dashboard', '/reports'],
    features: ['view_all_tvet_data', 'manage_trades', 'view_tvet_analytics'],
    actions: ['manage_instructors', 'view_all_reports'],
  },
  tvet_registrar: {
    routes: ['/dashboard', '/tvet/principal/dashboard'],
    features: ['manage_student_records', 'manage_admissions', 'process_transcripts'],
    actions: ['admit_student', 'create_transcript', 'manage_enrollment'],
  },
  chief_instructor: {
    routes: ['/dashboard', '/tvet/instructor/dashboard', '/tvet/workshop/dashboard'],
    features: ['manage_competency_units', 'assess_students', 'review_logbooks', 'manage_workshop', 'supervise_instructors'],
    actions: ['create_assessment', 'assess_competency', 'review_logbook', 'mark_attendance', 'manage_workshop'],
  },
  instructor: { // TVET instructor alias
    routes: ['/dashboard', '/tvet/instructor/dashboard'],
    features: ['manage_competency_units', 'assess_students', 'review_logbooks'],
    actions: ['create_assessment', 'assess_competency', 'review_logbook', 'mark_attendance'],
  },
  technician: {
    routes: ['/dashboard', '/lab/dashboard'],
    features: ['manage_equipment', 'manage_inventory'],
    actions: ['update_equipment_status', 'manage_inventory'],
  },

  // Support staff: roles with minimal system access
  // These roles need a dashboard but have limited functionality
  security: { // Alias for security_officer
    routes: ['/dashboard', '/security/dashboard'],
    features: ['manage_visitors', 'approve_gate_passes', 'track_incidents', 'manage_patrols'],
    actions: ['check_in_visitor', 'check_out_visitor', 'approve_pass', 'report_incident', 'start_patrol'],
  },
  patron: {
    routes: ['/dashboard', '/admin/activities'],
    features: ['manage_club_activities', 'view_student_roster'],
    actions: ['manage_club', 'schedule_activity'],
  },
  driver: {
    routes: ['/dashboard', '/transport/dashboard'],
    features: ['view_routes', 'view_schedule'],
    actions: ['view_route', 'report_issue'],
  },
  cook: {
    routes: ['/dashboard', '/catering/dashboard'],
    features: ['view_menu', 'view_dietary'],
    actions: ['view_menu', 'report_issue'],
  },
  cleaner: {
    routes: ['/dashboard'],
    features: [],
    actions: ['report_issue'],
  },
};

export function useCapabilities() {
  const { roles, hasRole } = useAuth();
  const { hasFeature } = useEntitlements();

  const capabilities = useMemo(() => {
    // AuthContext already normalizes roles:
    //   school_admin → admin, school_owner → owner,
    //   finance_officer → finance, head_of_department → hod
    // We use the normalized names directly. No re-normalization here.
    const userRoles = [...new Set(roles.map((r) => r.role))];

    // Merge capabilities from selected user roles
    const merged: RoleCapabilities = {
      routes: [],
      features: [],
      actions: [],
    };

    userRoles.forEach((role) => {
      const roleCaps = ROLE_CAPABILITIES[role];
      if (roleCaps) {
        merged.routes.push(...roleCaps.routes);
        merged.features.push(...roleCaps.features);
        merged.actions.push(...roleCaps.actions);
      }
    });

    // Deduplicate
    return {
      routes: [...new Set(merged.routes)],
      features: [...new Set(merged.features)],
      actions: [...new Set(merged.actions)],
    };
  }, [roles]);

  const canAccessRoute = (route: string): boolean => {
    // Normalize: strip trailing slashes for consistent matching
    const normalizedRoute = route.replace(/\/+$/, '') || '/';
    return capabilities.routes.some((allowedRoute) => {
      const normalizedAllowed = allowedRoute.replace(/\/+$/, '') || '/';
      // Exact match
      if (normalizedRoute === normalizedAllowed) return true;
      // Prefix match: allowed route must be followed by '/' in the actual route
      // e.g., '/admin' matches '/admin/dashboard' but NOT '/admin-xyz'
      if (normalizedRoute.startsWith(normalizedAllowed + '/')) return true;
      return false;
    });
  };

  const canUseFeature = async (featureKey: string): Promise<boolean> => {
    // Check role-based feature first
    if (!capabilities.features.includes(featureKey)) {
      return false;
    }

    // Check plan entitlement
    return await hasFeature(featureKey);
  };

  const canPerformAction = (action: string): boolean => {
    return capabilities.actions.includes(action);
  };

  const getHomeRoute = (): string => {
    // Check roles in priority order (highest to lowest)
    if (hasRole("platform_admin")) return "/platform-admin";
    if (hasRole("vendor")) return "/platform-admin/subscriptions"; // Vendor sees subscriptions only
    if (hasRole("school_owner") || hasRole("owner")) return "/owner/dashboard";

    // Standalone Principal (Admin + Principal) gets admin dashboard
    if (hasRole("admin") && hasRole("principal")) return "/admin/dashboard";
    if (hasRole("admin") || hasRole("school_admin")) return "/admin/dashboard";
    if (hasRole("principal")) return "/principal/dashboard";

    // University Roles (hierarchy: VC > Dean > Dept Chair > Lecturer > Registrar)
    if (hasRole("vice_chancellor")) return "/university/vc/dashboard";
    if (hasRole("dean")) return "/university/dean/dashboard";
    if (hasRole("department_chair")) return "/university/department-chair/dashboard";
    if (hasRole("registrar")) return "/university/registrar/dashboard";
    if (hasRole("lecturer")) return "/university/lecturer/dashboard";

    // TVET Roles (hierarchy: Principal > HOD > Liaison > Instructor > Workshop)
    if (hasRole("tvet_principal")) return "/tvet/principal/dashboard";
    if (hasRole("tvet_hod")) return "/tvet/hod/dashboard";
    if (hasRole("industrial_liaison")) return "/tvet/liaison/dashboard";
    if (hasRole("tvet_instructor")) return "/tvet/instructor/dashboard";
    if (hasRole("workshop_supervisor")) return "/tvet/workshop/dashboard";

    // Support Staff Roles
    if (hasRole("security_officer")) return "/security/dashboard";
    if (hasRole("matron")) return "/matron/dashboard";
    if (hasRole("warden")) return "/warden/dashboard";

    // DVC (University)
    if (hasRole("dvc")) return "/university/dvc/dashboard";

    // Additional Support Staff
    if (hasRole("librarian")) return "/librarian/dashboard";
    if (hasRole("bursar")) return "/bursar/dashboard";
    if (hasRole("alumni_officer")) return "/alumni/dashboard";
    if (hasRole("sports_coach")) return "/sports/dashboard";
    if (hasRole("lab_technician")) return "/lab/dashboard";
    if (hasRole("transport_officer")) return "/transport/dashboard";
    if (hasRole("procurement_officer")) return "/procurement/dashboard";
    if (hasRole("maintenance_officer")) return "/maintenance/dashboard";
    if (hasRole("catering_manager")) return "/catering/dashboard";
    if (hasRole("it_support")) return "/it/dashboard";
    if (hasRole("store_keeper")) return "/stores/dashboard";

    if (hasRole("exam_officer")) return "/exam/dashboard";
    if (hasRole("hod")) return "/hod/dashboard";
    if (hasRole("nurse")) return "/nurse/dashboard";
    if (hasRole("counselor")) return "/counselor/dashboard";
    if (hasRole("finance")) return "/finance/dashboard";
    if (hasRole("teacher")) return "/teacher/home";
    if (hasRole("parent")) return "/parent/home";
    if (hasRole("student")) return "/student/home";

    // Fallback to generic dashboard
    return "/dashboard";
  };

  return {
    capabilities,
    canAccessRoute,
    canUseFeature,
    canPerformAction,
    getHomeRoute,
  };
}
