-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance: shared
-- row-version bump. A BEFORE UPDATE trigger built on this function advances
-- version_no by exactly one on every update, so the row version cannot be skipped,
-- rewound or forgotten by a writer. Inserts start at version_no = 1 (column default).
CREATE OR REPLACE FUNCTION public.lms_bump_version_no()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.version_no := OLD.version_no + 1;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.lms_bump_version_no() FROM PUBLIC;
