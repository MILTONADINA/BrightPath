-- Feature 30 AS-GL4 / INV-AUTHZ-615: grade level creation intent.
-- Restore path: forward recovery; retain grade-level receipts. Reversal requires
-- a new migration and proof no GRADE_LEVEL_CREATE receipts remain; never delete
-- receipts to restore the earlier CHECK. RLS, deny policies and grants unchanged.
BEGIN;
ALTER TABLE public.academic_effect_intents
  DROP CONSTRAINT academic_effect_intents_operation_check;
ALTER TABLE public.academic_effect_intents
  ADD CONSTRAINT academic_effect_intents_operation_check CHECK (operation IN (
    'ASSESSMENT_POLICY_PUBLISH',
    'ASSESSMENT_POLICY_SUPERSEDE',
    'ASSESSMENT_DEFINE',
    'ASSESSMENT_CHANGE',
    'ACADEMIC_YEAR_CREATE',
    'CLASS_TEACHER_ASSIGN',
    'CLASS_TEACHER_CLEAR',
    'GRADE_LEVEL_CREATE'
  ));
COMMIT;
