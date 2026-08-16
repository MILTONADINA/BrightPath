-- A platform administrator is not necessarily a staff member of the customer
-- tenant being overridden. approved_by remains the profile-backed actor; the
-- optional staff_id FK is retained for legacy staff-originated overrides.
ALTER TABLE public.contract_overrides
  ALTER COLUMN staff_id DROP NOT NULL;

COMMENT ON COLUMN public.contract_overrides.staff_id IS
  'Optional tenant staff subject; platform-admin actor provenance is approved_by.';
