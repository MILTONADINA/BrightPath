-- Migration: Close RLS gaps for all tenant-scoped tables
-- Every table with tenant_id MUST have RLS enabled + tenant isolation policies
-- Uses get_user_tenant_id() and is_platform_admin() helper functions
-- Idempotent: uses DROP POLICY IF EXISTS before CREATE

BEGIN;

-- ============================================================
-- academic_departments
-- ============================================================
ALTER TABLE public.academic_departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "academic_departments_select_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_select_tenant" ON public.academic_departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_departments_insert_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_insert_tenant" ON public.academic_departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_departments_update_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_update_tenant" ON public.academic_departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_departments_delete_tenant" ON public.academic_departments;
CREATE POLICY "academic_departments_delete_tenant" ON public.academic_departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- academic_programs
-- ============================================================
ALTER TABLE public.academic_programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "academic_programs_select_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_select_tenant" ON public.academic_programs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_programs_insert_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_insert_tenant" ON public.academic_programs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_programs_update_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_update_tenant" ON public.academic_programs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "academic_programs_delete_tenant" ON public.academic_programs;
CREATE POLICY "academic_programs_delete_tenant" ON public.academic_programs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- activity_assessments
-- ============================================================
ALTER TABLE public.activity_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_assessments_select_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_select_tenant" ON public.activity_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_assessments_insert_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_insert_tenant" ON public.activity_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_assessments_update_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_update_tenant" ON public.activity_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_assessments_delete_tenant" ON public.activity_assessments;
CREATE POLICY "activity_assessments_delete_tenant" ON public.activity_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- activity_participation
-- ============================================================
ALTER TABLE public.activity_participation ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_participation_select_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_select_tenant" ON public.activity_participation
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_participation_insert_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_insert_tenant" ON public.activity_participation
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_participation_update_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_update_tenant" ON public.activity_participation
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_participation_delete_tenant" ON public.activity_participation;
CREATE POLICY "activity_participation_delete_tenant" ON public.activity_participation
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- activity_sessions
-- ============================================================
ALTER TABLE public.activity_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_sessions_select_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_select_tenant" ON public.activity_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_sessions_insert_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_insert_tenant" ON public.activity_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_sessions_update_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_update_tenant" ON public.activity_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "activity_sessions_delete_tenant" ON public.activity_sessions;
CREATE POLICY "activity_sessions_delete_tenant" ON public.activity_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- admission_number_settings
-- ============================================================
ALTER TABLE public.admission_number_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admission_number_settings_select_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_select_tenant" ON public.admission_number_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "admission_number_settings_insert_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_insert_tenant" ON public.admission_number_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "admission_number_settings_update_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_update_tenant" ON public.admission_number_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "admission_number_settings_delete_tenant" ON public.admission_number_settings;
CREATE POLICY "admission_number_settings_delete_tenant" ON public.admission_number_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- ai_settings
-- ============================================================
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_settings_select_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_select_tenant" ON public.ai_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "ai_settings_insert_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_insert_tenant" ON public.ai_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "ai_settings_update_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_update_tenant" ON public.ai_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "ai_settings_delete_tenant" ON public.ai_settings;
CREATE POLICY "ai_settings_delete_tenant" ON public.ai_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni
-- ============================================================
ALTER TABLE public.alumni ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_select_tenant" ON public.alumni;
CREATE POLICY "alumni_select_tenant" ON public.alumni
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_insert_tenant" ON public.alumni;
CREATE POLICY "alumni_insert_tenant" ON public.alumni
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_update_tenant" ON public.alumni;
CREATE POLICY "alumni_update_tenant" ON public.alumni
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_delete_tenant" ON public.alumni;
CREATE POLICY "alumni_delete_tenant" ON public.alumni
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni_contributions
-- ============================================================
ALTER TABLE public.alumni_contributions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_contributions_select_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_select_tenant" ON public.alumni_contributions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contributions_insert_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_insert_tenant" ON public.alumni_contributions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contributions_update_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_update_tenant" ON public.alumni_contributions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contributions_delete_tenant" ON public.alumni_contributions;
CREATE POLICY "alumni_contributions_delete_tenant" ON public.alumni_contributions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni_events
-- ============================================================
ALTER TABLE public.alumni_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_events_select_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_select_tenant" ON public.alumni_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_events_insert_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_insert_tenant" ON public.alumni_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_events_update_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_update_tenant" ON public.alumni_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_events_delete_tenant" ON public.alumni_events;
CREATE POLICY "alumni_events_delete_tenant" ON public.alumni_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- announcements
-- ============================================================
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "announcements_select_tenant" ON public.announcements;
CREATE POLICY "announcements_select_tenant" ON public.announcements
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "announcements_insert_tenant" ON public.announcements;
CREATE POLICY "announcements_insert_tenant" ON public.announcements
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "announcements_update_tenant" ON public.announcements;
CREATE POLICY "announcements_update_tenant" ON public.announcements
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "announcements_delete_tenant" ON public.announcements;
CREATE POLICY "announcements_delete_tenant" ON public.announcements
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- asset_categories
-- ============================================================
ALTER TABLE public.asset_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "asset_categories_select_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_select_tenant" ON public.asset_categories
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_categories_insert_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_insert_tenant" ON public.asset_categories
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_categories_update_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_update_tenant" ON public.asset_categories
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_categories_delete_tenant" ON public.asset_categories;
CREATE POLICY "asset_categories_delete_tenant" ON public.asset_categories
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- assets
-- ============================================================
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assets_select_tenant" ON public.assets;
CREATE POLICY "assets_select_tenant" ON public.assets
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assets_insert_tenant" ON public.assets;
CREATE POLICY "assets_insert_tenant" ON public.assets
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assets_update_tenant" ON public.assets;
CREATE POLICY "assets_update_tenant" ON public.assets
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assets_delete_tenant" ON public.assets;
CREATE POLICY "assets_delete_tenant" ON public.assets
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- assignment_submissions
-- ============================================================
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assignment_submissions_select_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_select_tenant" ON public.assignment_submissions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assignment_submissions_insert_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_insert_tenant" ON public.assignment_submissions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assignment_submissions_update_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_update_tenant" ON public.assignment_submissions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "assignment_submissions_delete_tenant" ON public.assignment_submissions;
CREATE POLICY "assignment_submissions_delete_tenant" ON public.assignment_submissions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attachment_logbooks
-- ============================================================
ALTER TABLE public.attachment_logbooks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attachment_logbooks_select_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_select_tenant" ON public.attachment_logbooks
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_logbooks_insert_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_insert_tenant" ON public.attachment_logbooks
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_logbooks_update_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_update_tenant" ON public.attachment_logbooks
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_logbooks_delete_tenant" ON public.attachment_logbooks;
CREATE POLICY "attachment_logbooks_delete_tenant" ON public.attachment_logbooks
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attachment_placements
-- ============================================================
ALTER TABLE public.attachment_placements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attachment_placements_select_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_select_tenant" ON public.attachment_placements
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_placements_insert_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_insert_tenant" ON public.attachment_placements
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_placements_update_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_update_tenant" ON public.attachment_placements
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attachment_placements_delete_tenant" ON public.attachment_placements;
CREATE POLICY "attachment_placements_delete_tenant" ON public.attachment_placements
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attendance_entries
-- ============================================================
ALTER TABLE public.attendance_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_entries_select_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_select_tenant" ON public.attendance_entries
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_entries_insert_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_insert_tenant" ON public.attendance_entries
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_entries_update_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_update_tenant" ON public.attendance_entries
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_entries_delete_tenant" ON public.attendance_entries;
CREATE POLICY "attendance_entries_delete_tenant" ON public.attendance_entries
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- attendance_records
-- ============================================================
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_records_select_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_select_tenant" ON public.attendance_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_records_insert_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_insert_tenant" ON public.attendance_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_records_update_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_update_tenant" ON public.attendance_records
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "attendance_records_delete_tenant" ON public.attendance_records;
CREATE POLICY "attendance_records_delete_tenant" ON public.attendance_records
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- bed_allocations
-- ============================================================
ALTER TABLE public.bed_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bed_allocations_select_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_select_tenant" ON public.bed_allocations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "bed_allocations_insert_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_insert_tenant" ON public.bed_allocations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "bed_allocations_update_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_update_tenant" ON public.bed_allocations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "bed_allocations_delete_tenant" ON public.bed_allocations;
CREATE POLICY "bed_allocations_delete_tenant" ON public.bed_allocations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- behavior_incidents
-- ============================================================
ALTER TABLE public.behavior_incidents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "behavior_incidents_select_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_select_tenant" ON public.behavior_incidents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "behavior_incidents_insert_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_insert_tenant" ON public.behavior_incidents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "behavior_incidents_update_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_update_tenant" ON public.behavior_incidents
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "behavior_incidents_delete_tenant" ON public.behavior_incidents;
CREATE POLICY "behavior_incidents_delete_tenant" ON public.behavior_incidents
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- broadcast_logs
-- ============================================================
ALTER TABLE public.broadcast_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "broadcast_logs_select_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_select_tenant" ON public.broadcast_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "broadcast_logs_insert_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_insert_tenant" ON public.broadcast_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "broadcast_logs_update_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_update_tenant" ON public.broadcast_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "broadcast_logs_delete_tenant" ON public.broadcast_logs;
CREATE POLICY "broadcast_logs_delete_tenant" ON public.broadcast_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- calendar_events
-- ============================================================
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "calendar_events_select_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_select_tenant" ON public.calendar_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "calendar_events_insert_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_insert_tenant" ON public.calendar_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "calendar_events_update_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_update_tenant" ON public.calendar_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "calendar_events_delete_tenant" ON public.calendar_events;
CREATE POLICY "calendar_events_delete_tenant" ON public.calendar_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- career_assessments
-- ============================================================
ALTER TABLE public.career_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "career_assessments_select_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_select_tenant" ON public.career_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_assessments_insert_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_insert_tenant" ON public.career_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_assessments_update_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_update_tenant" ON public.career_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_assessments_delete_tenant" ON public.career_assessments;
CREATE POLICY "career_assessments_delete_tenant" ON public.career_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- career_exploration_activities
-- ============================================================
ALTER TABLE public.career_exploration_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "career_exploration_activities_select_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_select_tenant" ON public.career_exploration_activities
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_exploration_activities_insert_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_insert_tenant" ON public.career_exploration_activities
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_exploration_activities_update_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_update_tenant" ON public.career_exploration_activities
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "career_exploration_activities_delete_tenant" ON public.career_exploration_activities;
CREATE POLICY "career_exploration_activities_delete_tenant" ON public.career_exploration_activities
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- child_milestone_progress
-- ============================================================
ALTER TABLE public.child_milestone_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "child_milestone_progress_select_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_select_tenant" ON public.child_milestone_progress
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "child_milestone_progress_insert_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_insert_tenant" ON public.child_milestone_progress
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "child_milestone_progress_update_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_update_tenant" ON public.child_milestone_progress
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "child_milestone_progress_delete_tenant" ON public.child_milestone_progress;
CREATE POLICY "child_milestone_progress_delete_tenant" ON public.child_milestone_progress
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- class_sections
-- ============================================================
ALTER TABLE public.class_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_sections_select_tenant" ON public.class_sections;
CREATE POLICY "class_sections_select_tenant" ON public.class_sections
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_sections_insert_tenant" ON public.class_sections;
CREATE POLICY "class_sections_insert_tenant" ON public.class_sections
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_sections_update_tenant" ON public.class_sections;
CREATE POLICY "class_sections_update_tenant" ON public.class_sections
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_sections_delete_tenant" ON public.class_sections;
CREATE POLICY "class_sections_delete_tenant" ON public.class_sections
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- class_subjects
-- ============================================================
ALTER TABLE public.class_subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_subjects_select_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_select_tenant" ON public.class_subjects
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_subjects_insert_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_insert_tenant" ON public.class_subjects
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_subjects_update_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_update_tenant" ON public.class_subjects
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "class_subjects_delete_tenant" ON public.class_subjects;
CREATE POLICY "class_subjects_delete_tenant" ON public.class_subjects
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- club_memberships
-- ============================================================
ALTER TABLE public.club_memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "club_memberships_select_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_select_tenant" ON public.club_memberships
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "club_memberships_insert_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_insert_tenant" ON public.club_memberships
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "club_memberships_update_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_update_tenant" ON public.club_memberships
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "club_memberships_delete_tenant" ON public.club_memberships;
CREATE POLICY "club_memberships_delete_tenant" ON public.club_memberships
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- communication_templates
-- ============================================================
ALTER TABLE public.communication_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "communication_templates_select_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_select_tenant" ON public.communication_templates
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "communication_templates_insert_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_insert_tenant" ON public.communication_templates
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "communication_templates_update_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_update_tenant" ON public.communication_templates
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "communication_templates_delete_tenant" ON public.communication_templates;
CREATE POLICY "communication_templates_delete_tenant" ON public.communication_templates
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- competency_assessments
-- ============================================================
ALTER TABLE public.competency_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "competency_assessments_select_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_select_tenant" ON public.competency_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_assessments_insert_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_insert_tenant" ON public.competency_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_assessments_update_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_update_tenant" ON public.competency_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_assessments_delete_tenant" ON public.competency_assessments;
CREATE POLICY "competency_assessments_delete_tenant" ON public.competency_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- competency_units
-- ============================================================
ALTER TABLE public.competency_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "competency_units_select_tenant" ON public.competency_units;
CREATE POLICY "competency_units_select_tenant" ON public.competency_units
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_units_insert_tenant" ON public.competency_units;
CREATE POLICY "competency_units_insert_tenant" ON public.competency_units
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_units_update_tenant" ON public.competency_units;
CREATE POLICY "competency_units_update_tenant" ON public.competency_units
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "competency_units_delete_tenant" ON public.competency_units;
CREATE POLICY "competency_units_delete_tenant" ON public.competency_units
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- counseling_sessions
-- ============================================================
ALTER TABLE public.counseling_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counseling_sessions_select_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_select_tenant" ON public.counseling_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "counseling_sessions_insert_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_insert_tenant" ON public.counseling_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "counseling_sessions_update_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_update_tenant" ON public.counseling_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "counseling_sessions_delete_tenant" ON public.counseling_sessions;
CREATE POLICY "counseling_sessions_delete_tenant" ON public.counseling_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_enrollments
-- ============================================================
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_enrollments_select_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_select_tenant" ON public.course_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_enrollments_insert_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_insert_tenant" ON public.course_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_enrollments_update_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_update_tenant" ON public.course_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_enrollments_delete_tenant" ON public.course_enrollments;
CREATE POLICY "course_enrollments_delete_tenant" ON public.course_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_materials
-- ============================================================
ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_materials_select_tenant" ON public.course_materials;
CREATE POLICY "course_materials_select_tenant" ON public.course_materials
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_materials_insert_tenant" ON public.course_materials;
CREATE POLICY "course_materials_insert_tenant" ON public.course_materials
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_materials_update_tenant" ON public.course_materials;
CREATE POLICY "course_materials_update_tenant" ON public.course_materials
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_materials_delete_tenant" ON public.course_materials;
CREATE POLICY "course_materials_delete_tenant" ON public.course_materials
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_offerings
-- ============================================================
ALTER TABLE public.course_offerings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_offerings_select_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_select_tenant" ON public.course_offerings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_offerings_insert_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_insert_tenant" ON public.course_offerings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_offerings_update_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_update_tenant" ON public.course_offerings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_offerings_delete_tenant" ON public.course_offerings;
CREATE POLICY "course_offerings_delete_tenant" ON public.course_offerings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- course_sections
-- ============================================================
ALTER TABLE public.course_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "course_sections_select_tenant" ON public.course_sections;
CREATE POLICY "course_sections_select_tenant" ON public.course_sections
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_sections_insert_tenant" ON public.course_sections;
CREATE POLICY "course_sections_insert_tenant" ON public.course_sections
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_sections_update_tenant" ON public.course_sections;
CREATE POLICY "course_sections_update_tenant" ON public.course_sections
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_sections_delete_tenant" ON public.course_sections;
CREATE POLICY "course_sections_delete_tenant" ON public.course_sections
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- credit_notes
-- ============================================================
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "credit_notes_select_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_select_tenant" ON public.credit_notes
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_notes_insert_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_insert_tenant" ON public.credit_notes
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_notes_update_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_update_tenant" ON public.credit_notes
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_notes_delete_tenant" ON public.credit_notes;
CREATE POLICY "credit_notes_delete_tenant" ON public.credit_notes
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- daily_activity_reports
-- ============================================================
ALTER TABLE public.daily_activity_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "daily_activity_reports_select_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_select_tenant" ON public.daily_activity_reports
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "daily_activity_reports_insert_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_insert_tenant" ON public.daily_activity_reports
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "daily_activity_reports_update_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_update_tenant" ON public.daily_activity_reports
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "daily_activity_reports_delete_tenant" ON public.daily_activity_reports;
CREATE POLICY "daily_activity_reports_delete_tenant" ON public.daily_activity_reports
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- department_delegations
-- ============================================================
ALTER TABLE public.department_delegations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "department_delegations_select_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_select_tenant" ON public.department_delegations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "department_delegations_insert_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_insert_tenant" ON public.department_delegations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "department_delegations_update_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_update_tenant" ON public.department_delegations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "department_delegations_delete_tenant" ON public.department_delegations;
CREATE POLICY "department_delegations_delete_tenant" ON public.department_delegations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- departments
-- ============================================================
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "departments_select_tenant" ON public.departments;
CREATE POLICY "departments_select_tenant" ON public.departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "departments_insert_tenant" ON public.departments;
CREATE POLICY "departments_insert_tenant" ON public.departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "departments_update_tenant" ON public.departments;
CREATE POLICY "departments_update_tenant" ON public.departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "departments_delete_tenant" ON public.departments;
CREATE POLICY "departments_delete_tenant" ON public.departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- developmental_milestones
-- ============================================================
ALTER TABLE public.developmental_milestones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "developmental_milestones_select_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_select_tenant" ON public.developmental_milestones
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "developmental_milestones_insert_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_insert_tenant" ON public.developmental_milestones
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "developmental_milestones_update_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_update_tenant" ON public.developmental_milestones
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "developmental_milestones_delete_tenant" ON public.developmental_milestones;
CREATE POLICY "developmental_milestones_delete_tenant" ON public.developmental_milestones
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- disciplinary_hearings
-- ============================================================
ALTER TABLE public.disciplinary_hearings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "disciplinary_hearings_select_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_select_tenant" ON public.disciplinary_hearings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_hearings_insert_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_insert_tenant" ON public.disciplinary_hearings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_hearings_update_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_update_tenant" ON public.disciplinary_hearings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_hearings_delete_tenant" ON public.disciplinary_hearings;
CREATE POLICY "disciplinary_hearings_delete_tenant" ON public.disciplinary_hearings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- disciplinary_sanctions
-- ============================================================
ALTER TABLE public.disciplinary_sanctions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "disciplinary_sanctions_select_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_select_tenant" ON public.disciplinary_sanctions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_sanctions_insert_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_insert_tenant" ON public.disciplinary_sanctions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_sanctions_update_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_update_tenant" ON public.disciplinary_sanctions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "disciplinary_sanctions_delete_tenant" ON public.disciplinary_sanctions;
CREATE POLICY "disciplinary_sanctions_delete_tenant" ON public.disciplinary_sanctions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- discipline_actions
-- ============================================================
ALTER TABLE public.discipline_actions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "discipline_actions_select_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_select_tenant" ON public.discipline_actions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "discipline_actions_insert_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_insert_tenant" ON public.discipline_actions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "discipline_actions_update_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_update_tenant" ON public.discipline_actions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "discipline_actions_delete_tenant" ON public.discipline_actions;
CREATE POLICY "discipline_actions_delete_tenant" ON public.discipline_actions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- dormitories
-- ============================================================
ALTER TABLE public.dormitories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dormitories_select_tenant" ON public.dormitories;
CREATE POLICY "dormitories_select_tenant" ON public.dormitories
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitories_insert_tenant" ON public.dormitories;
CREATE POLICY "dormitories_insert_tenant" ON public.dormitories
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitories_update_tenant" ON public.dormitories;
CREATE POLICY "dormitories_update_tenant" ON public.dormitories
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitories_delete_tenant" ON public.dormitories;
CREATE POLICY "dormitories_delete_tenant" ON public.dormitories
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- dormitory_rooms
-- ============================================================
ALTER TABLE public.dormitory_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dormitory_rooms_select_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_select_tenant" ON public.dormitory_rooms
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitory_rooms_insert_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_insert_tenant" ON public.dormitory_rooms
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitory_rooms_update_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_update_tenant" ON public.dormitory_rooms
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "dormitory_rooms_delete_tenant" ON public.dormitory_rooms;
CREATE POLICY "dormitory_rooms_delete_tenant" ON public.dormitory_rooms
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- driver_vehicle_assignments
-- ============================================================
ALTER TABLE public.driver_vehicle_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "driver_vehicle_assignments_select_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_select_tenant" ON public.driver_vehicle_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "driver_vehicle_assignments_insert_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_insert_tenant" ON public.driver_vehicle_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "driver_vehicle_assignments_update_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_update_tenant" ON public.driver_vehicle_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "driver_vehicle_assignments_delete_tenant" ON public.driver_vehicle_assignments;
CREATE POLICY "driver_vehicle_assignments_delete_tenant" ON public.driver_vehicle_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exam_seating
-- ============================================================
ALTER TABLE public.exam_seating ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exam_seating_select_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_select_tenant" ON public.exam_seating
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_seating_insert_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_insert_tenant" ON public.exam_seating
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_seating_update_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_update_tenant" ON public.exam_seating
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_seating_delete_tenant" ON public.exam_seating;
CREATE POLICY "exam_seating_delete_tenant" ON public.exam_seating
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exam_sessions
-- ============================================================
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exam_sessions_select_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_select_tenant" ON public.exam_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_sessions_insert_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_insert_tenant" ON public.exam_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_sessions_update_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_update_tenant" ON public.exam_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_sessions_delete_tenant" ON public.exam_sessions;
CREATE POLICY "exam_sessions_delete_tenant" ON public.exam_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exam_timetable_entries
-- ============================================================
ALTER TABLE public.exam_timetable_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exam_timetable_entries_select_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_select_tenant" ON public.exam_timetable_entries
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_timetable_entries_insert_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_insert_tenant" ON public.exam_timetable_entries
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_timetable_entries_update_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_update_tenant" ON public.exam_timetable_entries
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exam_timetable_entries_delete_tenant" ON public.exam_timetable_entries;
CREATE POLICY "exam_timetable_entries_delete_tenant" ON public.exam_timetable_entries
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- exeat_requests
-- ============================================================
ALTER TABLE public.exeat_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exeat_requests_select_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_select_tenant" ON public.exeat_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exeat_requests_insert_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_insert_tenant" ON public.exeat_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exeat_requests_update_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_update_tenant" ON public.exeat_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "exeat_requests_delete_tenant" ON public.exeat_requests;
CREATE POLICY "exeat_requests_delete_tenant" ON public.exeat_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- extra_curricular_activities
-- ============================================================
ALTER TABLE public.extra_curricular_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "extra_curricular_activities_select_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_select_tenant" ON public.extra_curricular_activities
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "extra_curricular_activities_insert_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_insert_tenant" ON public.extra_curricular_activities
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "extra_curricular_activities_update_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_update_tenant" ON public.extra_curricular_activities
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "extra_curricular_activities_delete_tenant" ON public.extra_curricular_activities;
CREATE POLICY "extra_curricular_activities_delete_tenant" ON public.extra_curricular_activities
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- faculties
-- ============================================================
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "faculties_select_tenant" ON public.faculties;
CREATE POLICY "faculties_select_tenant" ON public.faculties
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "faculties_insert_tenant" ON public.faculties;
CREATE POLICY "faculties_insert_tenant" ON public.faculties
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "faculties_update_tenant" ON public.faculties;
CREATE POLICY "faculties_update_tenant" ON public.faculties
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "faculties_delete_tenant" ON public.faculties;
CREATE POLICY "faculties_delete_tenant" ON public.faculties
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- feeding_logs
-- ============================================================
ALTER TABLE public.feeding_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "feeding_logs_select_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_select_tenant" ON public.feeding_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "feeding_logs_insert_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_insert_tenant" ON public.feeding_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "feeding_logs_update_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_update_tenant" ON public.feeding_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "feeding_logs_delete_tenant" ON public.feeding_logs;
CREATE POLICY "feeding_logs_delete_tenant" ON public.feeding_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- grade_levels
-- ============================================================
ALTER TABLE public.grade_levels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "grade_levels_select_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_select_tenant" ON public.grade_levels
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grade_levels_insert_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_insert_tenant" ON public.grade_levels
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grade_levels_update_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_update_tenant" ON public.grade_levels
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grade_levels_delete_tenant" ON public.grade_levels;
CREATE POLICY "grade_levels_delete_tenant" ON public.grade_levels
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- grading_systems
-- ============================================================
ALTER TABLE public.grading_systems ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "grading_systems_select_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_select_tenant" ON public.grading_systems
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grading_systems_insert_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_insert_tenant" ON public.grading_systems
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grading_systems_update_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_update_tenant" ON public.grading_systems
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "grading_systems_delete_tenant" ON public.grading_systems;
CREATE POLICY "grading_systems_delete_tenant" ON public.grading_systems
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- guardians
-- ============================================================
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guardians_select_tenant" ON public.guardians;
CREATE POLICY "guardians_select_tenant" ON public.guardians
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "guardians_insert_tenant" ON public.guardians;
CREATE POLICY "guardians_insert_tenant" ON public.guardians
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "guardians_update_tenant" ON public.guardians;
CREATE POLICY "guardians_update_tenant" ON public.guardians
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "guardians_delete_tenant" ON public.guardians;
CREATE POLICY "guardians_delete_tenant" ON public.guardians
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- hod_assignments
-- ============================================================
ALTER TABLE public.hod_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hod_assignments_select_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_select_tenant" ON public.hod_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hod_assignments_insert_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_insert_tenant" ON public.hod_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hod_assignments_update_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_update_tenant" ON public.hod_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hod_assignments_delete_tenant" ON public.hod_assignments;
CREATE POLICY "hod_assignments_delete_tenant" ON public.hod_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- hostel_allocations
-- ============================================================
ALTER TABLE public.hostel_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hostel_allocations_select_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_select_tenant" ON public.hostel_allocations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_allocations_insert_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_insert_tenant" ON public.hostel_allocations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_allocations_update_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_update_tenant" ON public.hostel_allocations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_allocations_delete_tenant" ON public.hostel_allocations;
CREATE POLICY "hostel_allocations_delete_tenant" ON public.hostel_allocations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- hostel_rooms
-- ============================================================
ALTER TABLE public.hostel_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hostel_rooms_select_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_select_tenant" ON public.hostel_rooms
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_rooms_insert_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_insert_tenant" ON public.hostel_rooms
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_rooms_update_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_update_tenant" ON public.hostel_rooms
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "hostel_rooms_delete_tenant" ON public.hostel_rooms;
CREATE POLICY "hostel_rooms_delete_tenant" ON public.hostel_rooms
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- house_points
-- ============================================================
ALTER TABLE public.house_points ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "house_points_select_tenant" ON public.house_points;
CREATE POLICY "house_points_select_tenant" ON public.house_points
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "house_points_insert_tenant" ON public.house_points;
CREATE POLICY "house_points_insert_tenant" ON public.house_points
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "house_points_update_tenant" ON public.house_points;
CREATE POLICY "house_points_update_tenant" ON public.house_points
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "house_points_delete_tenant" ON public.house_points;
CREATE POLICY "house_points_delete_tenant" ON public.house_points
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- houses
-- ============================================================
ALTER TABLE public.houses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "houses_select_tenant" ON public.houses;
CREATE POLICY "houses_select_tenant" ON public.houses
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "houses_insert_tenant" ON public.houses;
CREATE POLICY "houses_insert_tenant" ON public.houses
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "houses_update_tenant" ON public.houses;
CREATE POLICY "houses_update_tenant" ON public.houses
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "houses_delete_tenant" ON public.houses;
CREATE POLICY "houses_delete_tenant" ON public.houses
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- industry_attachments
-- ============================================================
ALTER TABLE public.industry_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "industry_attachments_select_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_select_tenant" ON public.industry_attachments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_attachments_insert_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_insert_tenant" ON public.industry_attachments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_attachments_update_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_update_tenant" ON public.industry_attachments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_attachments_delete_tenant" ON public.industry_attachments;
CREATE POLICY "industry_attachments_delete_tenant" ON public.industry_attachments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- industry_partners
-- ============================================================
ALTER TABLE public.industry_partners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "industry_partners_select_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_select_tenant" ON public.industry_partners
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_partners_insert_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_insert_tenant" ON public.industry_partners
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_partners_update_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_update_tenant" ON public.industry_partners
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "industry_partners_delete_tenant" ON public.industry_partners;
CREATE POLICY "industry_partners_delete_tenant" ON public.industry_partners
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- integration_settings
-- ============================================================
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "integration_settings_select_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_select_tenant" ON public.integration_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "integration_settings_insert_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_insert_tenant" ON public.integration_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "integration_settings_update_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_update_tenant" ON public.integration_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "integration_settings_delete_tenant" ON public.integration_settings;
CREATE POLICY "integration_settings_delete_tenant" ON public.integration_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- invigilator_assignments
-- ============================================================
ALTER TABLE public.invigilator_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invigilator_assignments_select_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_select_tenant" ON public.invigilator_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invigilator_assignments_insert_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_insert_tenant" ON public.invigilator_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invigilator_assignments_update_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_update_tenant" ON public.invigilator_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invigilator_assignments_delete_tenant" ON public.invigilator_assignments;
CREATE POLICY "invigilator_assignments_delete_tenant" ON public.invigilator_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- invoice_items
-- ============================================================
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoice_items_select_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_select_tenant" ON public.invoice_items
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invoice_items_insert_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_insert_tenant" ON public.invoice_items
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invoice_items_update_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_update_tenant" ON public.invoice_items
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "invoice_items_delete_tenant" ON public.invoice_items;
CREATE POLICY "invoice_items_delete_tenant" ON public.invoice_items
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- jss_practical_assessments
-- ============================================================
ALTER TABLE public.jss_practical_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "jss_practical_assessments_select_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_select_tenant" ON public.jss_practical_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_assessments_insert_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_insert_tenant" ON public.jss_practical_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_assessments_update_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_update_tenant" ON public.jss_practical_assessments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_assessments_delete_tenant" ON public.jss_practical_assessments;
CREATE POLICY "jss_practical_assessments_delete_tenant" ON public.jss_practical_assessments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- jss_practical_scores
-- ============================================================
ALTER TABLE public.jss_practical_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "jss_practical_scores_select_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_select_tenant" ON public.jss_practical_scores
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_scores_insert_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_insert_tenant" ON public.jss_practical_scores
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_scores_update_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_update_tenant" ON public.jss_practical_scores
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "jss_practical_scores_delete_tenant" ON public.jss_practical_scores;
CREATE POLICY "jss_practical_scores_delete_tenant" ON public.jss_practical_scores
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- kcpe_prep_modules
-- ============================================================
ALTER TABLE public.kcpe_prep_modules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kcpe_prep_modules_select_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_select_tenant" ON public.kcpe_prep_modules
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_prep_modules_insert_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_insert_tenant" ON public.kcpe_prep_modules
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_prep_modules_update_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_update_tenant" ON public.kcpe_prep_modules
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_prep_modules_delete_tenant" ON public.kcpe_prep_modules;
CREATE POLICY "kcpe_prep_modules_delete_tenant" ON public.kcpe_prep_modules
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- kcpe_student_progress
-- ============================================================
ALTER TABLE public.kcpe_student_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kcpe_student_progress_select_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_select_tenant" ON public.kcpe_student_progress
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_student_progress_insert_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_insert_tenant" ON public.kcpe_student_progress
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_student_progress_update_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_update_tenant" ON public.kcpe_student_progress
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "kcpe_student_progress_delete_tenant" ON public.kcpe_student_progress;
CREATE POLICY "kcpe_student_progress_delete_tenant" ON public.kcpe_student_progress
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lab_chemicals
-- ============================================================
ALTER TABLE public.lab_chemicals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lab_chemicals_select_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_select_tenant" ON public.lab_chemicals
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_chemicals_insert_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_insert_tenant" ON public.lab_chemicals
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_chemicals_update_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_update_tenant" ON public.lab_chemicals
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_chemicals_delete_tenant" ON public.lab_chemicals;
CREATE POLICY "lab_chemicals_delete_tenant" ON public.lab_chemicals
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lab_equipment
-- ============================================================
ALTER TABLE public.lab_equipment ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lab_equipment_select_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_select_tenant" ON public.lab_equipment
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_equipment_insert_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_insert_tenant" ON public.lab_equipment
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_equipment_update_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_update_tenant" ON public.lab_equipment
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_equipment_delete_tenant" ON public.lab_equipment;
CREATE POLICY "lab_equipment_delete_tenant" ON public.lab_equipment
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lab_maintenance
-- ============================================================
ALTER TABLE public.lab_maintenance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lab_maintenance_select_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_select_tenant" ON public.lab_maintenance
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_maintenance_insert_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_insert_tenant" ON public.lab_maintenance
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_maintenance_update_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_update_tenant" ON public.lab_maintenance
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lab_maintenance_delete_tenant" ON public.lab_maintenance;
CREATE POLICY "lab_maintenance_delete_tenant" ON public.lab_maintenance
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_books
-- ============================================================
ALTER TABLE public.library_books ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_books_select_tenant" ON public.library_books;
CREATE POLICY "library_books_select_tenant" ON public.library_books
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_books_insert_tenant" ON public.library_books;
CREATE POLICY "library_books_insert_tenant" ON public.library_books
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_books_update_tenant" ON public.library_books;
CREATE POLICY "library_books_update_tenant" ON public.library_books
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_books_delete_tenant" ON public.library_books;
CREATE POLICY "library_books_delete_tenant" ON public.library_books
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_borrowings
-- ============================================================
ALTER TABLE public.library_borrowings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_borrowings_select_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_select_tenant" ON public.library_borrowings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_borrowings_insert_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_insert_tenant" ON public.library_borrowings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_borrowings_update_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_update_tenant" ON public.library_borrowings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_borrowings_delete_tenant" ON public.library_borrowings;
CREATE POLICY "library_borrowings_delete_tenant" ON public.library_borrowings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_fines
-- ============================================================
ALTER TABLE public.library_fines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_fines_select_tenant" ON public.library_fines;
CREATE POLICY "library_fines_select_tenant" ON public.library_fines
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_fines_insert_tenant" ON public.library_fines;
CREATE POLICY "library_fines_insert_tenant" ON public.library_fines
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_fines_update_tenant" ON public.library_fines;
CREATE POLICY "library_fines_update_tenant" ON public.library_fines
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_fines_delete_tenant" ON public.library_fines;
CREATE POLICY "library_fines_delete_tenant" ON public.library_fines
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- library_reservations
-- ============================================================
ALTER TABLE public.library_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "library_reservations_select_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_select_tenant" ON public.library_reservations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_reservations_insert_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_insert_tenant" ON public.library_reservations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_reservations_update_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_update_tenant" ON public.library_reservations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "library_reservations_delete_tenant" ON public.library_reservations;
CREATE POLICY "library_reservations_delete_tenant" ON public.library_reservations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- lms_assignments
-- ============================================================
ALTER TABLE public.lms_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lms_assignments_select_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_select_tenant" ON public.lms_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lms_assignments_insert_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_insert_tenant" ON public.lms_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lms_assignments_update_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_update_tenant" ON public.lms_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "lms_assignments_delete_tenant" ON public.lms_assignments;
CREATE POLICY "lms_assignments_delete_tenant" ON public.lms_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- medical_records
-- ============================================================
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "medical_records_select_tenant" ON public.medical_records;
CREATE POLICY "medical_records_select_tenant" ON public.medical_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "medical_records_insert_tenant" ON public.medical_records;
CREATE POLICY "medical_records_insert_tenant" ON public.medical_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "medical_records_update_tenant" ON public.medical_records;
CREATE POLICY "medical_records_update_tenant" ON public.medical_records
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "medical_records_delete_tenant" ON public.medical_records;
CREATE POLICY "medical_records_delete_tenant" ON public.medical_records
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- mess_bills
-- ============================================================
ALTER TABLE public.mess_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mess_bills_select_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_select_tenant" ON public.mess_bills
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mess_bills_insert_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_insert_tenant" ON public.mess_bills
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mess_bills_update_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_update_tenant" ON public.mess_bills
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mess_bills_delete_tenant" ON public.mess_bills;
CREATE POLICY "mess_bills_delete_tenant" ON public.mess_bills
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- mpesa_settings
-- ============================================================
ALTER TABLE public.mpesa_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mpesa_settings_select_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_select_tenant" ON public.mpesa_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mpesa_settings_insert_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_insert_tenant" ON public.mpesa_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mpesa_settings_update_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_update_tenant" ON public.mpesa_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "mpesa_settings_delete_tenant" ON public.mpesa_settings;
CREATE POLICY "mpesa_settings_delete_tenant" ON public.mpesa_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- nap_logs
-- ============================================================
ALTER TABLE public.nap_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "nap_logs_select_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_select_tenant" ON public.nap_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "nap_logs_insert_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_insert_tenant" ON public.nap_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "nap_logs_update_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_update_tenant" ON public.nap_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "nap_logs_delete_tenant" ON public.nap_logs;
CREATE POLICY "nap_logs_delete_tenant" ON public.nap_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- parental_consents
-- ============================================================
ALTER TABLE public.parental_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "parental_consents_select_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_select_tenant" ON public.parental_consents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "parental_consents_insert_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_insert_tenant" ON public.parental_consents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "parental_consents_update_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_update_tenant" ON public.parental_consents
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "parental_consents_delete_tenant" ON public.parental_consents;
CREATE POLICY "parental_consents_delete_tenant" ON public.parental_consents
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- payment_history
-- ============================================================
ALTER TABLE public.payment_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_history_select_tenant" ON public.payment_history;
CREATE POLICY "payment_history_select_tenant" ON public.payment_history
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_history_insert_tenant" ON public.payment_history;
CREATE POLICY "payment_history_insert_tenant" ON public.payment_history
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_history_update_tenant" ON public.payment_history;
CREATE POLICY "payment_history_update_tenant" ON public.payment_history
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_history_delete_tenant" ON public.payment_history;
CREATE POLICY "payment_history_delete_tenant" ON public.payment_history
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- payment_plans
-- ============================================================
ALTER TABLE public.payment_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_plans_select_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_select_tenant" ON public.payment_plans
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_plans_insert_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_insert_tenant" ON public.payment_plans
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_plans_update_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_update_tenant" ON public.payment_plans
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_plans_delete_tenant" ON public.payment_plans;
CREATE POLICY "payment_plans_delete_tenant" ON public.payment_plans
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- prefect_board
-- ============================================================
ALTER TABLE public.prefect_board ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "prefect_board_select_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_select_tenant" ON public.prefect_board
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_board_insert_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_insert_tenant" ON public.prefect_board
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_board_update_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_update_tenant" ON public.prefect_board
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_board_delete_tenant" ON public.prefect_board;
CREATE POLICY "prefect_board_delete_tenant" ON public.prefect_board
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- prefect_duty_roster
-- ============================================================
ALTER TABLE public.prefect_duty_roster ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "prefect_duty_roster_select_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_select_tenant" ON public.prefect_duty_roster
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_duty_roster_insert_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_insert_tenant" ON public.prefect_duty_roster
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_duty_roster_update_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_update_tenant" ON public.prefect_duty_roster
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "prefect_duty_roster_delete_tenant" ON public.prefect_duty_roster;
CREATE POLICY "prefect_duty_roster_delete_tenant" ON public.prefect_duty_roster
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- principal_transfer_requests
-- ============================================================
ALTER TABLE public.principal_transfer_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "principal_transfer_requests_select_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_select_tenant" ON public.principal_transfer_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "principal_transfer_requests_insert_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_insert_tenant" ON public.principal_transfer_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "principal_transfer_requests_update_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_update_tenant" ON public.principal_transfer_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "principal_transfer_requests_delete_tenant" ON public.principal_transfer_requests;
CREATE POLICY "principal_transfer_requests_delete_tenant" ON public.principal_transfer_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- programs
-- ============================================================
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "programs_select_tenant" ON public.programs;
CREATE POLICY "programs_select_tenant" ON public.programs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "programs_insert_tenant" ON public.programs;
CREATE POLICY "programs_insert_tenant" ON public.programs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "programs_update_tenant" ON public.programs;
CREATE POLICY "programs_update_tenant" ON public.programs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "programs_delete_tenant" ON public.programs;
CREATE POLICY "programs_delete_tenant" ON public.programs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- public_users — SKIPPED: table may not exist as standalone
-- (Prisma model maps to auth schema or is a view)
-- ============================================================

-- ============================================================
-- reading_levels
-- ============================================================
ALTER TABLE public.reading_levels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reading_levels_select_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_select_tenant" ON public.reading_levels
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "reading_levels_insert_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_insert_tenant" ON public.reading_levels
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "reading_levels_update_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_update_tenant" ON public.reading_levels
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "reading_levels_delete_tenant" ON public.reading_levels;
CREATE POLICY "reading_levels_delete_tenant" ON public.reading_levels
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- refunds
-- ============================================================
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "refunds_select_tenant" ON public.refunds;
CREATE POLICY "refunds_select_tenant" ON public.refunds
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "refunds_insert_tenant" ON public.refunds;
CREATE POLICY "refunds_insert_tenant" ON public.refunds
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "refunds_update_tenant" ON public.refunds;
CREATE POLICY "refunds_update_tenant" ON public.refunds
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "refunds_delete_tenant" ON public.refunds;
CREATE POLICY "refunds_delete_tenant" ON public.refunds
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- research_projects
-- ============================================================
ALTER TABLE public.research_projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "research_projects_select_tenant" ON public.research_projects;
CREATE POLICY "research_projects_select_tenant" ON public.research_projects
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_projects_insert_tenant" ON public.research_projects;
CREATE POLICY "research_projects_insert_tenant" ON public.research_projects
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_projects_update_tenant" ON public.research_projects;
CREATE POLICY "research_projects_update_tenant" ON public.research_projects
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_projects_delete_tenant" ON public.research_projects;
CREATE POLICY "research_projects_delete_tenant" ON public.research_projects
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- route_stops
-- ============================================================
ALTER TABLE public.route_stops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "route_stops_select_tenant" ON public.route_stops;
CREATE POLICY "route_stops_select_tenant" ON public.route_stops
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "route_stops_insert_tenant" ON public.route_stops;
CREATE POLICY "route_stops_insert_tenant" ON public.route_stops
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "route_stops_update_tenant" ON public.route_stops;
CREATE POLICY "route_stops_update_tenant" ON public.route_stops
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "route_stops_delete_tenant" ON public.route_stops;
CREATE POLICY "route_stops_delete_tenant" ON public.route_stops
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- schools
-- ============================================================
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "schools_select_tenant" ON public.schools;
CREATE POLICY "schools_select_tenant" ON public.schools
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "schools_insert_tenant" ON public.schools;
CREATE POLICY "schools_insert_tenant" ON public.schools
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "schools_update_tenant" ON public.schools;
CREATE POLICY "schools_update_tenant" ON public.schools
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "schools_delete_tenant" ON public.schools;
CREATE POLICY "schools_delete_tenant" ON public.schools
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- security_audit_events
-- ============================================================
ALTER TABLE public.security_audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "security_audit_events_select_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_select_tenant" ON public.security_audit_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_events_insert_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_insert_tenant" ON public.security_audit_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_events_update_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_update_tenant" ON public.security_audit_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_events_delete_tenant" ON public.security_audit_events;
CREATE POLICY "security_audit_events_delete_tenant" ON public.security_audit_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- security_audit_log
-- ============================================================
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "security_audit_log_select_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_select_tenant" ON public.security_audit_log
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_log_insert_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_insert_tenant" ON public.security_audit_log
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_log_update_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_update_tenant" ON public.security_audit_log
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "security_audit_log_delete_tenant" ON public.security_audit_log;
CREATE POLICY "security_audit_log_delete_tenant" ON public.security_audit_log
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- semesters
-- ============================================================
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "semesters_select_tenant" ON public.semesters;
CREATE POLICY "semesters_select_tenant" ON public.semesters
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "semesters_insert_tenant" ON public.semesters;
CREATE POLICY "semesters_insert_tenant" ON public.semesters
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "semesters_update_tenant" ON public.semesters;
CREATE POLICY "semesters_update_tenant" ON public.semesters
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "semesters_delete_tenant" ON public.semesters;
CREATE POLICY "semesters_delete_tenant" ON public.semesters
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sms_settings
-- ============================================================
ALTER TABLE public.sms_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sms_settings_select_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_select_tenant" ON public.sms_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sms_settings_insert_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_insert_tenant" ON public.sms_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sms_settings_update_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_update_tenant" ON public.sms_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sms_settings_delete_tenant" ON public.sms_settings;
CREATE POLICY "sms_settings_delete_tenant" ON public.sms_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sports_events
-- ============================================================
ALTER TABLE public.sports_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sports_events_select_tenant" ON public.sports_events;
CREATE POLICY "sports_events_select_tenant" ON public.sports_events
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_events_insert_tenant" ON public.sports_events;
CREATE POLICY "sports_events_insert_tenant" ON public.sports_events
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_events_update_tenant" ON public.sports_events;
CREATE POLICY "sports_events_update_tenant" ON public.sports_events
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_events_delete_tenant" ON public.sports_events;
CREATE POLICY "sports_events_delete_tenant" ON public.sports_events
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sports_team_members
-- ============================================================
ALTER TABLE public.sports_team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sports_team_members_select_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_select_tenant" ON public.sports_team_members
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_team_members_insert_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_insert_tenant" ON public.sports_team_members
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_team_members_update_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_update_tenant" ON public.sports_team_members
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_team_members_delete_tenant" ON public.sports_team_members;
CREATE POLICY "sports_team_members_delete_tenant" ON public.sports_team_members
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- sports_teams
-- ============================================================
ALTER TABLE public.sports_teams ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sports_teams_select_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_select_tenant" ON public.sports_teams
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_teams_insert_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_insert_tenant" ON public.sports_teams
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_teams_update_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_update_tenant" ON public.sports_teams
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "sports_teams_delete_tenant" ON public.sports_teams;
CREATE POLICY "sports_teams_delete_tenant" ON public.sports_teams
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_departments
-- ============================================================
ALTER TABLE public.staff_departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_departments_select_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_select_tenant" ON public.staff_departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_departments_insert_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_insert_tenant" ON public.staff_departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_departments_update_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_update_tenant" ON public.staff_departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_departments_delete_tenant" ON public.staff_departments;
CREATE POLICY "staff_departments_delete_tenant" ON public.staff_departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_leave_balances
-- ============================================================
ALTER TABLE public.staff_leave_balances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_leave_balances_select_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_select_tenant" ON public.staff_leave_balances
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_balances_insert_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_insert_tenant" ON public.staff_leave_balances
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_balances_update_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_update_tenant" ON public.staff_leave_balances
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_balances_delete_tenant" ON public.staff_leave_balances;
CREATE POLICY "staff_leave_balances_delete_tenant" ON public.staff_leave_balances
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_leave_requests
-- ============================================================
ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_leave_requests_select_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_select_tenant" ON public.staff_leave_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_requests_insert_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_insert_tenant" ON public.staff_leave_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_requests_update_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_update_tenant" ON public.staff_leave_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_leave_requests_delete_tenant" ON public.staff_leave_requests;
CREATE POLICY "staff_leave_requests_delete_tenant" ON public.staff_leave_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- staff_subject_assignments
-- ============================================================
ALTER TABLE public.staff_subject_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_subject_assignments_select_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_select_tenant" ON public.staff_subject_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_subject_assignments_insert_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_insert_tenant" ON public.staff_subject_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_subject_assignments_update_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_update_tenant" ON public.staff_subject_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "staff_subject_assignments_delete_tenant" ON public.staff_subject_assignments;
CREATE POLICY "staff_subject_assignments_delete_tenant" ON public.staff_subject_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_achievements
-- ============================================================
ALTER TABLE public.student_achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_achievements_select_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_select_tenant" ON public.student_achievements
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_achievements_insert_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_insert_tenant" ON public.student_achievements
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_achievements_update_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_update_tenant" ON public.student_achievements
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_achievements_delete_tenant" ON public.student_achievements;
CREATE POLICY "student_achievements_delete_tenant" ON public.student_achievements
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_certificates
-- ============================================================
ALTER TABLE public.student_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_certificates_select_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_select_tenant" ON public.student_certificates
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_certificates_insert_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_insert_tenant" ON public.student_certificates
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_certificates_update_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_update_tenant" ON public.student_certificates
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_certificates_delete_tenant" ON public.student_certificates;
CREATE POLICY "student_certificates_delete_tenant" ON public.student_certificates
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_clubs
-- ============================================================
ALTER TABLE public.student_clubs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_clubs_select_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_select_tenant" ON public.student_clubs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_clubs_insert_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_insert_tenant" ON public.student_clubs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_clubs_update_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_update_tenant" ON public.student_clubs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_clubs_delete_tenant" ON public.student_clubs;
CREATE POLICY "student_clubs_delete_tenant" ON public.student_clubs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_course_enrollments
-- ============================================================
ALTER TABLE public.student_course_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_course_enrollments_select_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_select_tenant" ON public.student_course_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_course_enrollments_insert_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_insert_tenant" ON public.student_course_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_course_enrollments_update_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_update_tenant" ON public.student_course_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_course_enrollments_delete_tenant" ON public.student_course_enrollments;
CREATE POLICY "student_course_enrollments_delete_tenant" ON public.student_course_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_enrollments
-- ============================================================
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_enrollments_select_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_select_tenant" ON public.student_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_enrollments_insert_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_insert_tenant" ON public.student_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_enrollments_update_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_update_tenant" ON public.student_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_enrollments_delete_tenant" ON public.student_enrollments;
CREATE POLICY "student_enrollments_delete_tenant" ON public.student_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_guardians
-- ============================================================
ALTER TABLE public.student_guardians ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_guardians_select_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_select_tenant" ON public.student_guardians
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_guardians_insert_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_insert_tenant" ON public.student_guardians
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_guardians_update_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_update_tenant" ON public.student_guardians
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_guardians_delete_tenant" ON public.student_guardians;
CREATE POLICY "student_guardians_delete_tenant" ON public.student_guardians
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_house_assignments
-- ============================================================
ALTER TABLE public.student_house_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_house_assignments_select_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_select_tenant" ON public.student_house_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_house_assignments_insert_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_insert_tenant" ON public.student_house_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_house_assignments_update_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_update_tenant" ON public.student_house_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_house_assignments_delete_tenant" ON public.student_house_assignments;
CREATE POLICY "student_house_assignments_delete_tenant" ON public.student_house_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_medical_records
-- ============================================================
ALTER TABLE public.student_medical_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_medical_records_select_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_select_tenant" ON public.student_medical_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_medical_records_insert_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_insert_tenant" ON public.student_medical_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_medical_records_update_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_update_tenant" ON public.student_medical_records
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_medical_records_delete_tenant" ON public.student_medical_records;
CREATE POLICY "student_medical_records_delete_tenant" ON public.student_medical_records
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_program_enrollments
-- ============================================================
ALTER TABLE public.student_program_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_program_enrollments_select_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_select_tenant" ON public.student_program_enrollments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_program_enrollments_insert_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_insert_tenant" ON public.student_program_enrollments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_program_enrollments_update_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_update_tenant" ON public.student_program_enrollments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_program_enrollments_delete_tenant" ON public.student_program_enrollments;
CREATE POLICY "student_program_enrollments_delete_tenant" ON public.student_program_enrollments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- student_subject_combinations
-- ============================================================
ALTER TABLE public.student_subject_combinations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_subject_combinations_select_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_select_tenant" ON public.student_subject_combinations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_subject_combinations_insert_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_insert_tenant" ON public.student_subject_combinations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_subject_combinations_update_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_update_tenant" ON public.student_subject_combinations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_subject_combinations_delete_tenant" ON public.student_subject_combinations;
CREATE POLICY "student_subject_combinations_delete_tenant" ON public.student_subject_combinations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- subject_assignments
-- ============================================================
ALTER TABLE public.subject_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subject_assignments_select_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_select_tenant" ON public.subject_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_assignments_insert_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_insert_tenant" ON public.subject_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_assignments_update_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_update_tenant" ON public.subject_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_assignments_delete_tenant" ON public.subject_assignments;
CREATE POLICY "subject_assignments_delete_tenant" ON public.subject_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- subject_combinations
-- ============================================================
ALTER TABLE public.subject_combinations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subject_combinations_select_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_select_tenant" ON public.subject_combinations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_combinations_insert_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_insert_tenant" ON public.subject_combinations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_combinations_update_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_update_tenant" ON public.subject_combinations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subject_combinations_delete_tenant" ON public.subject_combinations;
CREATE POLICY "subject_combinations_delete_tenant" ON public.subject_combinations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- system_settings
-- ============================================================
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "system_settings_select_tenant" ON public.system_settings;
CREATE POLICY "system_settings_select_tenant" ON public.system_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "system_settings_insert_tenant" ON public.system_settings;
CREATE POLICY "system_settings_insert_tenant" ON public.system_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "system_settings_update_tenant" ON public.system_settings;
CREATE POLICY "system_settings_update_tenant" ON public.system_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "system_settings_delete_tenant" ON public.system_settings;
CREATE POLICY "system_settings_delete_tenant" ON public.system_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- tenant_settings
-- ============================================================
ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_settings_select_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_select_tenant" ON public.tenant_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "tenant_settings_insert_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_insert_tenant" ON public.tenant_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "tenant_settings_update_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_update_tenant" ON public.tenant_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "tenant_settings_delete_tenant" ON public.tenant_settings;
CREATE POLICY "tenant_settings_delete_tenant" ON public.tenant_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- thesis_submissions
-- ============================================================
ALTER TABLE public.thesis_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "thesis_submissions_select_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_select_tenant" ON public.thesis_submissions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_submissions_insert_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_insert_tenant" ON public.thesis_submissions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_submissions_update_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_update_tenant" ON public.thesis_submissions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_submissions_delete_tenant" ON public.thesis_submissions;
CREATE POLICY "thesis_submissions_delete_tenant" ON public.thesis_submissions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- timetable_entries
-- ============================================================
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "timetable_entries_select_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_select_tenant" ON public.timetable_entries
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetable_entries_insert_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_insert_tenant" ON public.timetable_entries
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetable_entries_update_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_update_tenant" ON public.timetable_entries
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetable_entries_delete_tenant" ON public.timetable_entries;
CREATE POLICY "timetable_entries_delete_tenant" ON public.timetable_entries
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- timetables
-- ============================================================
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "timetables_select_tenant" ON public.timetables;
CREATE POLICY "timetables_select_tenant" ON public.timetables
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetables_insert_tenant" ON public.timetables;
CREATE POLICY "timetables_insert_tenant" ON public.timetables
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetables_update_tenant" ON public.timetables;
CREATE POLICY "timetables_update_tenant" ON public.timetables
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "timetables_delete_tenant" ON public.timetables;
CREATE POLICY "timetables_delete_tenant" ON public.timetables
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- toilet_training_logs
-- ============================================================
ALTER TABLE public.toilet_training_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "toilet_training_logs_select_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_select_tenant" ON public.toilet_training_logs
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "toilet_training_logs_insert_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_insert_tenant" ON public.toilet_training_logs
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "toilet_training_logs_update_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_update_tenant" ON public.toilet_training_logs
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "toilet_training_logs_delete_tenant" ON public.toilet_training_logs;
CREATE POLICY "toilet_training_logs_delete_tenant" ON public.toilet_training_logs
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- trade_departments
-- ============================================================
ALTER TABLE public.trade_departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "trade_departments_select_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_select_tenant" ON public.trade_departments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "trade_departments_insert_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_insert_tenant" ON public.trade_departments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "trade_departments_update_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_update_tenant" ON public.trade_departments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "trade_departments_delete_tenant" ON public.trade_departments;
CREATE POLICY "trade_departments_delete_tenant" ON public.trade_departments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transcript_requests
-- ============================================================
ALTER TABLE public.transcript_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transcript_requests_select_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_select_tenant" ON public.transcript_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transcript_requests_insert_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_insert_tenant" ON public.transcript_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transcript_requests_update_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_update_tenant" ON public.transcript_requests
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transcript_requests_delete_tenant" ON public.transcript_requests;
CREATE POLICY "transcript_requests_delete_tenant" ON public.transcript_requests
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_assignments
-- ============================================================
ALTER TABLE public.transport_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_assignments_select_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_select_tenant" ON public.transport_assignments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_assignments_insert_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_insert_tenant" ON public.transport_assignments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_assignments_update_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_update_tenant" ON public.transport_assignments
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_assignments_delete_tenant" ON public.transport_assignments;
CREATE POLICY "transport_assignments_delete_tenant" ON public.transport_assignments
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_drivers
-- ============================================================
ALTER TABLE public.transport_drivers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_drivers_select_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_select_tenant" ON public.transport_drivers
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_drivers_insert_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_insert_tenant" ON public.transport_drivers
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_drivers_update_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_update_tenant" ON public.transport_drivers
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_drivers_delete_tenant" ON public.transport_drivers;
CREATE POLICY "transport_drivers_delete_tenant" ON public.transport_drivers
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_routes
-- ============================================================
ALTER TABLE public.transport_routes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_routes_select_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_select_tenant" ON public.transport_routes
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_routes_insert_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_insert_tenant" ON public.transport_routes
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_routes_update_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_update_tenant" ON public.transport_routes
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_routes_delete_tenant" ON public.transport_routes;
CREATE POLICY "transport_routes_delete_tenant" ON public.transport_routes
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- transport_vehicles
-- ============================================================
ALTER TABLE public.transport_vehicles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transport_vehicles_select_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_select_tenant" ON public.transport_vehicles
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_vehicles_insert_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_insert_tenant" ON public.transport_vehicles
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_vehicles_update_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_update_tenant" ON public.transport_vehicles
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "transport_vehicles_delete_tenant" ON public.transport_vehicles;
CREATE POLICY "transport_vehicles_delete_tenant" ON public.transport_vehicles
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- university_applications
-- ============================================================
ALTER TABLE public.university_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "university_applications_select_tenant" ON public.university_applications;
CREATE POLICY "university_applications_select_tenant" ON public.university_applications
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_applications_insert_tenant" ON public.university_applications;
CREATE POLICY "university_applications_insert_tenant" ON public.university_applications
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_applications_update_tenant" ON public.university_applications;
CREATE POLICY "university_applications_update_tenant" ON public.university_applications
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_applications_delete_tenant" ON public.university_applications;
CREATE POLICY "university_applications_delete_tenant" ON public.university_applications
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- university_courses
-- ============================================================
ALTER TABLE public.university_courses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "university_courses_select_tenant" ON public.university_courses;
CREATE POLICY "university_courses_select_tenant" ON public.university_courses
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_courses_insert_tenant" ON public.university_courses;
CREATE POLICY "university_courses_insert_tenant" ON public.university_courses
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_courses_update_tenant" ON public.university_courses;
CREATE POLICY "university_courses_update_tenant" ON public.university_courses
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_courses_delete_tenant" ON public.university_courses;
CREATE POLICY "university_courses_delete_tenant" ON public.university_courses
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- university_hostels
-- ============================================================
ALTER TABLE public.university_hostels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "university_hostels_select_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_select_tenant" ON public.university_hostels
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_hostels_insert_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_insert_tenant" ON public.university_hostels
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_hostels_update_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_update_tenant" ON public.university_hostels
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "university_hostels_delete_tenant" ON public.university_hostels;
CREATE POLICY "university_hostels_delete_tenant" ON public.university_hostels
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- user_invitations
-- ============================================================
ALTER TABLE public.user_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_invitations_select_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_select_tenant" ON public.user_invitations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_insert_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_insert_tenant" ON public.user_invitations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_update_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_update_tenant" ON public.user_invitations
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_delete_tenant" ON public.user_invitations;
CREATE POLICY "user_invitations_delete_tenant" ON public.user_invitations
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- user_invitations_v2
-- ============================================================
ALTER TABLE public.user_invitations_v2 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_invitations_v2_select_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_select_tenant" ON public.user_invitations_v2
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_v2_insert_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_insert_tenant" ON public.user_invitations_v2
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_v2_update_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_update_tenant" ON public.user_invitations_v2
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_invitations_v2_delete_tenant" ON public.user_invitations_v2;
CREATE POLICY "user_invitations_v2_delete_tenant" ON public.user_invitations_v2
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- user_sessions
-- ============================================================
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_sessions_select_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_select_tenant" ON public.user_sessions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_sessions_insert_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_insert_tenant" ON public.user_sessions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_sessions_update_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_update_tenant" ON public.user_sessions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "user_sessions_delete_tenant" ON public.user_sessions;
CREATE POLICY "user_sessions_delete_tenant" ON public.user_sessions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- whatsapp_settings
-- ============================================================
ALTER TABLE public.whatsapp_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "whatsapp_settings_select_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_select_tenant" ON public.whatsapp_settings
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "whatsapp_settings_insert_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_insert_tenant" ON public.whatsapp_settings
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "whatsapp_settings_update_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_update_tenant" ON public.whatsapp_settings
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "whatsapp_settings_delete_tenant" ON public.whatsapp_settings;
CREATE POLICY "whatsapp_settings_delete_tenant" ON public.whatsapp_settings
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

COMMIT;
