-- ==========================================
-- Final Index Cleanup Migration
-- Fix duplicate index and remaining unindexed FKs
-- ==========================================

-- 1. Remove duplicate index on classes table
DROP INDEX IF EXISTS public.idx_classes_class_teacher_id_fk;

-- 2. Add missing foreign key indexes (using regular CREATE INDEX for migration compatibility)
CREATE INDEX IF NOT EXISTS idx_assessment_types_organization_id 
    ON public.assessment_types(organization_id);

CREATE INDEX IF NOT EXISTS idx_student_enrollments_term_id 
    ON public.student_enrollments(term_id);

CREATE INDEX IF NOT EXISTS idx_student_exam_reg_course_reg_id 
    ON public.student_exam_registrations(student_course_registration_id);

CREATE INDEX IF NOT EXISTS idx_student_exam_registrations_tenant 
    ON public.student_exam_registrations(tenant_id);

CREATE INDEX IF NOT EXISTS idx_student_guardians_tenant 
    ON public.student_guardians(tenant_id);

CREATE INDEX IF NOT EXISTS idx_student_house_assign_year 
    ON public.student_house_assignments(academic_year_id);

CREATE INDEX IF NOT EXISTS idx_student_house_assign_tenant 
    ON public.student_house_assignments(tenant_id);

CREATE INDEX IF NOT EXISTS idx_student_medical_records_tenant 
    ON public.student_medical_records(tenant_id);

CREATE INDEX IF NOT EXISTS idx_student_scholarships_year 
    ON public.student_scholarships(academic_year_id);

CREATE INDEX IF NOT EXISTS idx_student_transport_tenant 
    ON public.student_transport(tenant_id);

CREATE INDEX IF NOT EXISTS idx_subject_assignments_tenant 
    ON public.subject_assignments(tenant_id);

CREATE INDEX IF NOT EXISTS idx_tertiary_exam_invig_tenant 
    ON public.tertiary_exam_invigilators(tenant_id);

CREATE INDEX IF NOT EXISTS idx_tertiary_exam_tt_offering 
    ON public.tertiary_exam_timetable(course_offering_id);

CREATE INDEX IF NOT EXISTS idx_tertiary_exam_tt_tenant 
    ON public.tertiary_exam_timetable(tenant_id);

CREATE INDEX IF NOT EXISTS idx_timetable_entries_tenant 
    ON public.timetable_entries(tenant_id);

CREATE INDEX IF NOT EXISTS idx_transcripts_academic_year 
    ON public.transcripts(academic_year_id);

CREATE INDEX IF NOT EXISTS idx_transcripts_tenant 
    ON public.transcripts(tenant_id);

CREATE INDEX IF NOT EXISTS idx_transport_assignments_tenant 
    ON public.transport_assignments(tenant_id);

CREATE INDEX IF NOT EXISTS idx_user_roles_school 
    ON public.user_roles(school_id);

CREATE INDEX IF NOT EXISTS idx_user_security_settings_tenant 
    ON public.user_security_settings(tenant_id);

-- Verification
DO $$
BEGIN
    RAISE NOTICE 'Final index cleanup complete';
    RAISE NOTICE 'Dropped duplicate idx_classes_class_teacher_id_fk';
    RAISE NOTICE 'Added 20 missing FK indexes';
END $$;
