-- Is homeroom teacher check
CREATE OR REPLACE FUNCTION is_homeroom_teacher(p_user_id UUID, p_class_section_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'class_sections' AND column_name = 'homeroom_teacher_id'
  ) THEN
    RETURN EXISTS (SELECT 1 FROM class_sections cs WHERE cs.id = p_class_section_id AND cs.homeroom_teacher_id = p_user_id);
  END IF;
  RETURN false;
END;
$$;
