import type { RoleCapabilities } from "./types";

export const TERTIARY_ROLES: Record<string, RoleCapabilities> = {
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
      '/tertiary/progression',
      '/tertiary/graduation',
      '/tertiary/offerings/publish',
      '/tertiary/catalogue',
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
      '/tertiary/admissions',
      '/tertiary/progression',
      '/tertiary/offerings/publish',
    ],
    features: ['manage_faculty', 'view_faculty_data', 'approve_courses', 'manage_department_chairs'],
    actions: ['approve_courses', 'manage_lecturers', 'view_faculty_reports', 'approve_grades'],
  },
  lecturer: {
    routes: ['/dashboard', '/university/lecturer/dashboard'],
    features: ['manage_courses', 'enter_grades', 'manage_course_materials', 'view_student_roster'],
    actions: ['create_assessment', 'enter_grades', 'upload_materials', 'mark_attendance'],
  },
  registrar: {
    routes: ['/dashboard', '/university/registrar/dashboard', '/tertiary/admissions', '/tertiary/progression', '/tertiary/graduation', '/tertiary/offerings/publish', '/tertiary/catalogue'],
    features: ['manage_student_records', 'manage_admissions', 'process_transcripts', 'manage_graduation'],
    actions: ['admit_student', 'create_transcript', 'manage_enrollment', 'generate_reports'],
  },
  department_chair: {
    routes: [
      '/dashboard',
      '/university/department-chair/dashboard',
      '/university/lecturer/dashboard',
      '/tertiary/offerings/publish',
    ],
    features: ['manage_department', 'assign_courses', 'manage_staff_schedule', 'view_department_analytics'],
    actions: ['assign_instructor', 'create_section', 'view_course_reports', 'manage_curriculum'],
  },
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
  industrial_liaison: {
    routes: ['/dashboard', '/tvet/liaison/dashboard'],
    features: ['manage_industry_partners', 'manage_placements', 'track_mous', 'collect_feedback'],
    actions: ['add_partner', 'create_placement', 'manage_mou', 'send_partner_reports'],
  },
  hod_tvet: {
    routes: [
      '/dashboard',
      '/tvet/hod/dashboard',
      '/tvet/instructor/dashboard',
      '/tertiary/admissions',
    ],
    features: ['manage_trade_department', 'assign_units', 'view_trade_analytics', 'manage_instructors'],
    actions: ['assign_instructor', 'create_unit', 'view_trade_reports', 'manage_curriculum'],
  },
  workshop_supervisor: {
    routes: ['/dashboard', '/tvet/workshop/dashboard'],
    features: ['manage_equipment', 'track_maintenance', 'manage_safety', 'view_usage_logs'],
    actions: ['log_maintenance', 'update_equipment_status', 'submit_safety_check', 'checkout_equipment'],
  },
};
