-- Feature 06 FR-019 (J088, J104): a hostel and a stay are drafted by one person
-- and approved by another; a stay names its planned days. Rows written before
-- this carry no drafter and stay as they are. Both tables already carry
-- tenant_id and row security. Additive: no row is rewritten.
ALTER TABLE public.university_hostels
  ADD COLUMN IF NOT EXISTS drafted_by uuid,
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;
ALTER TABLE public.university_hostels
  ADD CONSTRAINT university_hostels_two_people
  CHECK (approved_by IS NULL OR approved_by IS DISTINCT FROM drafted_by);

ALTER TABLE public.hostel_allocations
  ADD COLUMN IF NOT EXISTS drafted_by uuid,
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS stay_starts_on date,
  ADD COLUMN IF NOT EXISTS stay_ends_on date;
ALTER TABLE public.hostel_allocations
  ADD CONSTRAINT hostel_allocations_two_people
  CHECK (approved_by IS NULL OR approved_by IS DISTINCT FROM drafted_by),
  ADD CONSTRAINT hostel_allocations_stay_order
  CHECK (stay_ends_on IS NULL OR stay_starts_on IS NULL OR stay_ends_on >= stay_starts_on);
