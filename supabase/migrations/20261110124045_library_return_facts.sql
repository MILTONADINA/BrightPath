-- BP-LIBRARY-RETURN-001 (US-23.6 / FR-020): a physical return is recorded as
-- its own append-only fact, one per borrowing. The first successful return
-- is the result; a duplicate return replays that stored fact instead of
-- releasing availability again or raising a 400.
--
-- Expand-only: one new table with RLS on, tenant_id, and a unique key that
-- makes the first return the single fact for its borrowing. No fine, debt or
-- payment state is read or written by a return; the disputed physical
-- condition is a separate boolean on this fact.
BEGIN;

CREATE TABLE public.library_return_facts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  borrowing_id UUID NOT NULL REFERENCES public.library_borrowings(id) ON DELETE NO ACTION,
  returned_date DATE NOT NULL,
  condition_disputed BOOLEAN NOT NULL DEFAULT false,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_return_facts_borrowing_key UNIQUE (tenant_id, borrowing_id)
);

ALTER TABLE public.library_return_facts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_return_facts FROM anon, authenticated;

DROP POLICY IF EXISTS library_return_facts_deny_direct ON public.library_return_facts;
CREATE POLICY library_return_facts_deny_direct ON public.library_return_facts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
