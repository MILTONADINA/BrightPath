-- FR-016 / US-87.9: digital and take-home sittings are examination modes in
-- their own right. Each needs its own activation (FR-001) and its own custody
-- profile (FR-016); paper custody never proves them. This widens the mode
-- vocabulary of the three mode-bearing tables to seven values. Existing rows
-- keep their values; no row is rewritten.

ALTER TABLE public.university_exam_timetable
  DROP CONSTRAINT IF EXISTS university_exam_timetable_exam_mode_check;
ALTER TABLE public.university_exam_timetable
  ADD CONSTRAINT university_exam_timetable_exam_mode_check
  CHECK (exam_mode IN ('written', 'practical', 'oral', 'competency', 'external', 'digital', 'take_home'));

ALTER TABLE public.university_exam_mode_activations
  DROP CONSTRAINT IF EXISTS university_exam_mode_activations_exam_mode_check;
ALTER TABLE public.university_exam_mode_activations
  ADD CONSTRAINT university_exam_mode_activations_exam_mode_check
  CHECK (exam_mode IN ('written', 'practical', 'oral', 'competency', 'external', 'digital', 'take_home'));

ALTER TABLE public.university_exam_mode_custody_profiles
  DROP CONSTRAINT IF EXISTS university_exam_mode_custody_profiles_mode_known;
ALTER TABLE public.university_exam_mode_custody_profiles
  ADD CONSTRAINT university_exam_mode_custody_profiles_mode_known
  CHECK (exam_mode IN ('written', 'practical', 'oral', 'competency', 'external', 'digital', 'take_home'));
