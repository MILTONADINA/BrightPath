-- BP-ACADEMIC-CALENDAR-001 / INV-TENANCY-098: standalone year creation intent.
-- Restore path: forward recovery; retain year-create receipts. Reversal requires
-- a new migration and proof no ACADEMIC_YEAR_CREATE receipts remain; never delete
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
    'ACADEMIC_YEAR_CREATE'
  ));
COMMIT;
