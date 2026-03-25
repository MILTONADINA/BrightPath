-- Migration: Add tenant_id to 20 FK-only tables for direct tenant scoping
-- Audit A1.2: tenant_id gaps
-- All tables currently have 0 rows, so no backfill needed
-- Date: 2026-03-21

BEGIN;

-- Add tenant_id column + index to each table
-- Using UUID type to match the tenants.id column

ALTER TABLE alumni_employment ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE alumni_event_registrations ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE asset_maintenance ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE asset_transfers ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE course_prerequisites ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE credit_note_applications ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE equipment_usage_log ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE forum_replies ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE forum_topics ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE message_recipients ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE partner_contacts ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE payment_allocations ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE payment_installments ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE program_courses ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE quiz_attempts ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE research_members ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE section_instructors ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE student_scholarships ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);
ALTER TABLE thesis_examiners ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id);

-- Create indexes for query performance
CREATE INDEX IF NOT EXISTS idx_alumni_employment_tenant ON alumni_employment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_registrations_tenant ON alumni_event_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_asset_maintenance_tenant ON asset_maintenance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_asset_transfers_tenant ON asset_transfers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_prerequisites_tenant ON course_prerequisites(tenant_id);
CREATE INDEX IF NOT EXISTS idx_credit_note_applications_tenant ON credit_note_applications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_equipment_usage_log_tenant ON equipment_usage_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_forum_replies_tenant ON forum_replies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_forum_topics_tenant ON forum_topics(tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_recipients_tenant ON message_recipients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_partner_contacts_tenant ON partner_contacts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_tenant ON payment_allocations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_installments_tenant ON payment_installments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_program_courses_tenant ON program_courses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_tenant ON quiz_attempts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_tenant ON quiz_questions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_research_members_tenant ON research_members(tenant_id);
CREATE INDEX IF NOT EXISTS idx_section_instructors_tenant ON section_instructors(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_scholarships_tenant ON student_scholarships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_thesis_examiners_tenant ON thesis_examiners(tenant_id);

-- Now update RLS policies on these tables to use tenant_id directly
-- Drop the permissive USING(true) policies and replace with tenant-scoped ones

DROP POLICY IF EXISTS "alumni_employment_all" ON alumni_employment;
DROP POLICY IF EXISTS "alumni_employment_tenant" ON alumni_employment;
CREATE POLICY "alumni_employment_tenant" ON alumni_employment FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_event_registrations_all" ON alumni_event_registrations;
DROP POLICY IF EXISTS "alumni_event_registrations_tenant" ON alumni_event_registrations;
CREATE POLICY "alumni_event_registrations_tenant" ON alumni_event_registrations FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_maintenance_all" ON asset_maintenance;
DROP POLICY IF EXISTS "asset_maintenance_tenant" ON asset_maintenance;
CREATE POLICY "asset_maintenance_tenant" ON asset_maintenance FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "asset_transfers_all" ON asset_transfers;
DROP POLICY IF EXISTS "asset_transfers_tenant" ON asset_transfers;
CREATE POLICY "asset_transfers_tenant" ON asset_transfers FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "course_prerequisites_all" ON course_prerequisites;
DROP POLICY IF EXISTS "course_prerequisites_tenant" ON course_prerequisites;
CREATE POLICY "course_prerequisites_tenant" ON course_prerequisites FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "credit_note_applications_all" ON credit_note_applications;
DROP POLICY IF EXISTS "credit_note_applications_tenant" ON credit_note_applications;
CREATE POLICY "credit_note_applications_tenant" ON credit_note_applications FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "forum_replies_all" ON forum_replies;
DROP POLICY IF EXISTS "forum_replies_tenant" ON forum_replies;
CREATE POLICY "forum_replies_tenant" ON forum_replies FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "forum_topics_all" ON forum_topics;
DROP POLICY IF EXISTS "forum_topics_tenant" ON forum_topics;
CREATE POLICY "forum_topics_tenant" ON forum_topics FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "message_recipients_all" ON message_recipients;
DROP POLICY IF EXISTS "message_recipients_tenant" ON message_recipients;
CREATE POLICY "message_recipients_tenant" ON message_recipients FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "partner_contacts_all" ON partner_contacts;
DROP POLICY IF EXISTS "partner_contacts_tenant" ON partner_contacts;
CREATE POLICY "partner_contacts_tenant" ON partner_contacts FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_allocations_all" ON payment_allocations;
DROP POLICY IF EXISTS "payment_allocations_tenant" ON payment_allocations;
CREATE POLICY "payment_allocations_tenant" ON payment_allocations FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "payment_installments_all" ON payment_installments;
DROP POLICY IF EXISTS "payment_installments_tenant" ON payment_installments;
CREATE POLICY "payment_installments_tenant" ON payment_installments FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "program_courses_all" ON program_courses;
DROP POLICY IF EXISTS "program_courses_tenant" ON program_courses;
CREATE POLICY "program_courses_tenant" ON program_courses FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "quiz_attempts_all" ON quiz_attempts;
DROP POLICY IF EXISTS "quiz_attempts_tenant" ON quiz_attempts;
CREATE POLICY "quiz_attempts_tenant" ON quiz_attempts FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "quiz_questions_all" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_tenant" ON quiz_questions;
CREATE POLICY "quiz_questions_tenant" ON quiz_questions FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "research_members_all" ON research_members;
DROP POLICY IF EXISTS "research_members_tenant" ON research_members;
CREATE POLICY "research_members_tenant" ON research_members FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "section_instructors_all" ON section_instructors;
DROP POLICY IF EXISTS "section_instructors_tenant" ON section_instructors;
CREATE POLICY "section_instructors_tenant" ON section_instructors FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "student_scholarships_all" ON student_scholarships;
DROP POLICY IF EXISTS "student_scholarships_tenant" ON student_scholarships;
CREATE POLICY "student_scholarships_tenant" ON student_scholarships FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "thesis_examiners_all" ON thesis_examiners;
DROP POLICY IF EXISTS "thesis_examiners_tenant" ON thesis_examiners;
CREATE POLICY "thesis_examiners_tenant" ON thesis_examiners FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- equipment_usage_log already has user_id policy, add tenant policy too
DROP POLICY IF EXISTS "equipment_usage_log_user" ON equipment_usage_log;
DROP POLICY IF EXISTS "equipment_usage_log_tenant" ON equipment_usage_log;
CREATE POLICY "equipment_usage_log_tenant" ON equipment_usage_log FOR ALL USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

COMMIT;
