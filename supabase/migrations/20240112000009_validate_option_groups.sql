-- Validate option group selections
CREATE OR REPLACE FUNCTION validate_option_group_selections(p_student_id UUID, p_selections JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF p_selections IS NULL OR jsonb_array_length(p_selections) = 0 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'No selections provided');
  END IF;
  RETURN jsonb_build_object('valid', true);
END;
$$;
