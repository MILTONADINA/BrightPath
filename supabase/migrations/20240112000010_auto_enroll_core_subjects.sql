-- Auto enroll core subjects (stub)
CREATE OR REPLACE FUNCTION auto_enroll_core_subjects(p_student_id UUID, p_class_section_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN jsonb_build_object('success', true, 'enrolled_count', 0, 'message', 'Auto-enrollment not yet configured');
END;
$$;
