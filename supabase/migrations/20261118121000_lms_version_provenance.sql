-- FR-004 (feature 66): a publication or release instant is not authority by itself,
-- and a new LMS aggregate carries a version. These six tables were admitted by
-- scope and RLS but had neither a version column nor (for the two release
-- instants) a version beside released_at.
--
-- Down path:
--   ALTER TABLE public.lms_recordings DROP COLUMN IF EXISTS version_no;
--   ALTER TABLE public.lms_discussion_holds DROP COLUMN IF EXISTS version_no;
--   ALTER TABLE public.lms_discussion_retention_plan_items DROP COLUMN IF EXISTS version_no;
--   ALTER TABLE public.lms_quiz_cohort_members DROP COLUMN IF EXISTS version_no;
--   ALTER TABLE public.lms_topic_view_marks DROP COLUMN IF EXISTS version_no;
--   ALTER TABLE public.lms_topic_counters DROP COLUMN IF EXISTS version_no;

ALTER TABLE public.lms_topic_counters
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1;
ALTER TABLE public.lms_topic_view_marks
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1;
ALTER TABLE public.lms_quiz_cohort_members
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1;
ALTER TABLE public.lms_discussion_retention_plan_items
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1;
ALTER TABLE public.lms_discussion_holds
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1;
ALTER TABLE public.lms_recordings
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1;
