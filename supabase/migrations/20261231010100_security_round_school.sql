-- Feature 33 (PROVISIONAL): a guard round records its school. Nullable: a round
-- written before this has no school recorded, is never backfilled and cannot be
-- issued on. The backend writes it from the officer's stored grant.
ALTER TABLE public.security_rounds
  ADD COLUMN IF NOT EXISTS organization_id uuid
    REFERENCES public.organizations (id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_security_rounds_school
  ON public.security_rounds (tenant_id, organization_id, created_at DESC);
