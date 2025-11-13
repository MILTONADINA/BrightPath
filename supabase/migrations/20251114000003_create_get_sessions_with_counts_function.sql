-- Function to get attendance sessions with record counts efficiently
CREATE OR REPLACE FUNCTION get_sessions_with_counts(p_school_id UUID, p_class_section_id UUID DEFAULT NULL, p_date DATE DEFAULT NULL)
RETURNS TABLE (
  session_id UUID,
  session_date DATE,
  session_type TEXT,
  class_name TEXT,
  course_name TEXT,
  total_records BIGINT,
  present_count BIGINT,
  absent_count BIGINT,
  late_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id AS session_id,
    s.date AS session_date,
    s.session_type,
    cs.name AS class_name,
    c.name AS course_name,
    COUNT(ar.id) AS total_records,
    COUNT(CASE WHEN ar.status = 'present' THEN 1 END) AS present_count,
    COUNT(CASE WHEN ar.status = 'absent' THEN 1 END) AS absent_count,
    COUNT(CASE WHEN ar.status = 'late' THEN 1 END) AS late_count
  FROM
    public.attendance_sessions AS s
  LEFT JOIN
    public.attendance_records AS ar ON s.id = ar.session_id
  LEFT JOIN
    public.class_sections AS cs ON s.class_section_id = cs.id
  LEFT JOIN
    public.courses AS c ON s.course_id = c.id
  WHERE
    s.school_id = p_school_id AND
    (p_class_section_id IS NULL OR s.class_section_id = p_class_section_id) AND
    (p_date IS NULL OR s.date = p_date)
  GROUP BY
    s.id, cs.name, c.name
  ORDER BY
    s.date DESC;
END;
$$ LANGUAGE plpgsql;
