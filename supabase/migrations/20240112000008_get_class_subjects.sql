-- Get class subjects
CREATE OR REPLACE FUNCTION get_class_subjects(p_class_section_id UUID)
RETURNS TABLE(subject_id UUID, subject_name TEXT, subject_code TEXT, is_core BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY SELECT s.id, s.name, s.code, false::BOOLEAN
  FROM subjects s JOIN courses c ON c.subject_id = s.id
  JOIN class_sections cs ON cs.program_id = c.program_id WHERE cs.id = p_class_section_id;
EXCEPTION WHEN OTHERS THEN
  RETURN;
END;
$$;
