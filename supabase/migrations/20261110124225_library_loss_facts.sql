-- BP-LIBRARY-LOSS-001 (US-23.7 / FR-018): a lost or damaged copy is recorded by
-- an explicit human operation as a versioned custody fact, and reviewed by a
-- distinct reviewer. Nothing else (a due date, a job, a missing return) creates
-- one, and a loss fact never writes money.
--
-- Expand-only. Three changes:
--  1. library_copies.status and library_copy_custody.event accept the loss
--     states and their events (lost, damaged, restored). Existing rows keep their
--     values; the constraints only widen.
--  2. library_loss_facts is a new tenant-scoped, append-only table. Version 1 is
--     the recording; version 2 is the review. A trigger refuses UPDATE and DELETE,
--     so prior custody evidence cannot be rewritten.
--  3. RLS is enabled with direct access denied to non-bypass roles, as for the
--     other library custody tables.
BEGIN;

ALTER TABLE public.library_copies
  DROP CONSTRAINT IF EXISTS library_copies_status_check;

ALTER TABLE public.library_copies
  ADD CONSTRAINT library_copies_status_check
  CHECK (status IN ('available', 'retired', 'lost', 'damaged'));

ALTER TABLE public.library_copy_custody
  DROP CONSTRAINT IF EXISTS library_copy_custody_event_check;

ALTER TABLE public.library_copy_custody
  ADD CONSTRAINT library_copy_custody_event_check
  CHECK (event IN (
    'registered', 'loaned', 'returned', 'retired', 'lost', 'damaged', 'restored'
  ));

CREATE TABLE public.library_loss_facts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  loss_id UUID NOT NULL,
  version INTEGER NOT NULL,
  event VARCHAR(20) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  decision VARCHAR(20) NULL,
  copy_id UUID NOT NULL REFERENCES public.library_copies(id) ON DELETE NO ACTION,
  borrowing_id UUID NULL REFERENCES public.library_borrowings(id) ON DELETE NO ACTION,
  note VARCHAR(500) NULL,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_loss_facts_version_key UNIQUE (loss_id, version),
  CONSTRAINT library_loss_facts_event_check
    CHECK (event IN ('recorded', 'reviewed')),
  CONSTRAINT library_loss_facts_kind_check
    CHECK (kind IN ('lost', 'damaged')),
  CONSTRAINT library_loss_facts_decision_check
    CHECK (decision IS NULL OR decision IN ('confirmed', 'dismissed')),
  CONSTRAINT library_loss_facts_shape_check CHECK (
    (event = 'recorded' AND version = 1 AND decision IS NULL)
    OR (event = 'reviewed' AND version = 2 AND decision IS NOT NULL)
  )
);

CREATE INDEX idx_library_loss_facts_copy
  ON public.library_loss_facts (tenant_id, copy_id);

CREATE OR REPLACE FUNCTION public.library_loss_facts_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'library_loss_facts is append-only';
END;
$$;

CREATE TRIGGER library_loss_facts_no_update_delete
  BEFORE UPDATE OR DELETE ON public.library_loss_facts
  FOR EACH ROW EXECUTE FUNCTION public.library_loss_facts_append_only();

ALTER TABLE public.library_loss_facts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_loss_facts FROM anon, authenticated;

DROP POLICY IF EXISTS library_loss_facts_deny_direct ON public.library_loss_facts;
CREATE POLICY library_loss_facts_deny_direct ON public.library_loss_facts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
