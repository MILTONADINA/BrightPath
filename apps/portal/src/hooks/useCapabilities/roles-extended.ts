import type { RoleCapabilities } from "./types";

export const EXTENDED_ROLES: Record<string, RoleCapabilities> = {
  owner: {
    routes: ['/owner', '/owner/dashboard', '/owner/console', '/owner/schools', '/owner/assign-principals', '/owner/transfer-requests', '/owner/billing', '/owner/settings', '/owner/analytics', '/owner/policies', '/owner/network'],
    features: ['manage_network', 'view_organization_analytics', 'manage_schools', 'assign_principals', 'manage_org_billing'],
    actions: ['add_school', 'assign_principal', 'create_transfer_request', 'view_org_billing', 'manage_org_settings'],
  },
  org_admin: {
    routes: ['/dashboard', '/org', '/org/dashboard', '/org/network-analytics', '/owner/schools', '/owner/billing', '/owner/settings', '/owner/analytics', '/admin/users-roles', '/settings', '/reports', '/analytics'],
    features: ['manage_network', 'view_organization_analytics', 'manage_schools'],
    actions: ['add_school', 'view_org_billing', 'manage_org_settings'],
  },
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
  class_teacher: {
    routes: ['/dashboard', '/teacher/home', '/teacher/my-classes', '/teacher/attendance', '/teacher/assessments', '/teacher/grade-entry', '/teacher/materials', '/teacher/timetable', '/teacher/messages', '/teacher/analytics', '/students', '/attendance', '/grades'],
    features: ['mark_attendance', 'enter_grades', 'upload_materials', 'create_assessments', 'message_own_students', 'manage_class'],
    actions: ['take_attendance', 'submit_grades', 'upload_material', 'create_assessment', 'message_students', 'message_parents', 'manage_class_records'],
  },
  deputy_vice_chancellor: {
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
  instructor: {
    routes: ['/dashboard', '/tvet/instructor/dashboard'],
    features: ['manage_competency_units', 'assess_students', 'review_logbooks'],
    actions: ['create_assessment', 'assess_competency', 'review_logbook', 'mark_attendance'],
  },
  technician: {
    routes: ['/dashboard', '/lab/dashboard'],
    features: ['manage_equipment', 'manage_inventory'],
    actions: ['update_equipment_status', 'manage_inventory'],
  },
  security: {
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
