-- BP-ACADEMIC-ASSIGNMENT-001, feature 31 FR-001.c: class teacher intents.
-- Restore path: forward recovery; retain class teacher receipts. Reversal requires
-- a new migration and proof no CLASS_TEACHER_ASSIGN or CLASS_TEACHER_CLEAR
-- receipts remain; never delete receipts to restore the earlier CHECK. Only the
-- constraint changes: no stored row, RLS policy or grant is touched.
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
    'CLASS_TEACHER_CLEAR'
  ));
COMMIT;
