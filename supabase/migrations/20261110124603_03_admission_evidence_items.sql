-- supabase/migrations/20261112084153_03_admission_evidence_items.sql
--
-- BP-APPLICATION-EVIDENCE-REQUEST-001 / FR-002, acceptance
-- BP-APPLICATION-EVIDENCE-REQUEST-AC-001 (features/feature-04-admissions.md):
-- responses use private file custody; receipt/delivery are separate from
-- evidence verification.
--
-- admission_evidence_items: one append-only response item per (request,
-- item_version). The custody path is issued by the backend (never chosen by a
-- client). receipt_state moves once, RESERVED -> RECEIVED; there is no
-- verification column on this table by design.
--
-- admission_evidence_verifications: the separate, append-only verification fact,
-- written only by the staff verify transition, for a RECEIVED item.
--
-- Scope: tenant_id plus the school leaf organization_id on every row (ADR-006).
-- Composite foreign keys keep every child in the same tenant, school and
-- application as its parent. service_role (backend Prisma) bypasses RLS, so the
-- backend predicate on every query is the isolation boundary; RLS here denies
-- every direct client role (evidence is private file custody, never a direct
-- client read).

-- A same-scope composite key on the request so an item can cite request,
-- application, school and tenant together.
ALTER TABLE public.admission_evidence_requests
  ADD CONSTRAINT admission_evidence_requests_scope_application_key
  UNIQUE (tenant_id, organization_id, application_id, id);

CREATE TABLE IF NOT EXISTS public.admission_evidence_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  evidence_request_id uuid NOT NULL,
  -- Copied from the request at reservation and re-checked against the newest
  -- approved EVIDENCE_CRITERIA version; never client-chosen.
  purpose varchar(80) NOT NULL CHECK (length(purpose) > 0),
  item_version integer NOT NULL CHECK (item_version >= 1),
  -- Server-issued private custody path (tenant/school/request/item scoped).
  custody_path varchar(400) NOT NULL CHECK (length(custody_path) > 0),
  -- File id reported by the custody adapter at receipt; null while RESERVED.
  custody_file_ref varchar(200),
  declared_mime_type varchar(120) NOT NULL,
  declared_size_bytes bigint NOT NULL CHECK (declared_size_bytes > 0),
  receipt_state varchar(20) NOT NULL DEFAULT 'RESERVED'
    CHECK (receipt_state IN ('RESERVED', 'RECEIVED')),
  reservation_expires_at timestamptz NOT NULL,
  received_at timestamptz,
  received_by uuid,
  receipt_intent_id varchar(120) CHECK (receipt_intent_id IS NULL OR length(receipt_intent_id) > 0),
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  reserved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (receipt_state = 'RESERVED' AND received_at IS NULL AND custody_file_ref IS NULL AND receipt_intent_id IS NULL)
    OR (receipt_state = 'RECEIVED' AND received_at IS NOT NULL AND custody_file_ref IS NOT NULL AND receipt_intent_id IS NOT NULL)
  ),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (tenant_id, receipt_intent_id),
  UNIQUE (tenant_id, custody_path),
  UNIQUE (tenant_id, organization_id, evidence_request_id, item_version),
  UNIQUE (tenant_id, organization_id, id),
  UNIQUE (tenant_id, organization_id, application_id, id),
  CONSTRAINT admission_evidence_items_application_fkey
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT admission_evidence_items_request_fkey
  FOREIGN KEY (tenant_id, organization_id, application_id, evidence_request_id)
    REFERENCES public.admission_evidence_requests (tenant_id, organization_id, application_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_admission_evidence_items_request
  ON public.admission_evidence_items (tenant_id, organization_id, evidence_request_id);

CREATE INDEX IF NOT EXISTS idx_admission_evidence_items_application
  ON public.admission_evidence_items (tenant_id, organization_id, application_id);

ALTER TABLE public.admission_evidence_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_evidence_items_deny_direct" ON public.admission_evidence_items
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Append-only: the only permitted change is the single receipt transition
-- RESERVED -> RECEIVED, which sets exactly the receipt columns. Every other
-- column is immutable and rows are never deleted (history is retained).
CREATE OR REPLACE FUNCTION public.admission_evidence_items_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'admission_evidence_items is append-only' USING ERRCODE = '55000';
  END IF;
  IF OLD.receipt_state <> 'RESERVED' OR NEW.receipt_state <> 'RECEIVED' THEN
    RAISE EXCEPTION 'admission_evidence_items allows only RESERVED -> RECEIVED' USING ERRCODE = '55000';
  END IF;
  IF NEW.id <> OLD.id
    OR NEW.tenant_id <> OLD.tenant_id
    OR NEW.organization_id <> OLD.organization_id
    OR NEW.application_id <> OLD.application_id
    OR NEW.evidence_request_id <> OLD.evidence_request_id
    OR NEW.purpose <> OLD.purpose
    OR NEW.item_version <> OLD.item_version
    OR NEW.custody_path <> OLD.custody_path
    OR NEW.declared_mime_type <> OLD.declared_mime_type
    OR NEW.declared_size_bytes <> OLD.declared_size_bytes
    OR NEW.reservation_expires_at <> OLD.reservation_expires_at
    OR NEW.intent_id <> OLD.intent_id
    OR NEW.reserved_by IS DISTINCT FROM OLD.reserved_by
    OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'admission_evidence_items columns are immutable' USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER admission_evidence_items_append_only_update
  BEFORE UPDATE ON public.admission_evidence_items
  FOR EACH ROW EXECUTE FUNCTION public.admission_evidence_items_append_only();

CREATE TRIGGER admission_evidence_items_append_only_delete
  BEFORE DELETE ON public.admission_evidence_items
  FOR EACH ROW EXECUTE FUNCTION public.admission_evidence_items_append_only();

CREATE TABLE IF NOT EXISTS public.admission_evidence_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  evidence_item_id uuid NOT NULL,
  verification_version integer NOT NULL CHECK (verification_version >= 1),
  -- Closed vocabulary pending the school's LB-07 admission policy; see the
  -- open question in the FR-002 handoff notes. The verify operation is disabled.
  verification_state varchar(20) NOT NULL
    CHECK (verification_state IN ('VERIFIED', 'NOT_VERIFIED')),
  verified_by uuid NOT NULL,
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (tenant_id, organization_id, evidence_item_id, verification_version),
  FOREIGN KEY (tenant_id, organization_id, application_id, evidence_item_id)
    REFERENCES public.admission_evidence_items (tenant_id, organization_id, application_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_admission_evidence_verifications_item
  ON public.admission_evidence_verifications (tenant_id, organization_id, evidence_item_id);

ALTER TABLE public.admission_evidence_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_evidence_verifications_deny_direct" ON public.admission_evidence_verifications
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- A verification fact cites a RECEIVED item only, and is itself append-only.
CREATE OR REPLACE FUNCTION public.admission_evidence_verifications_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'admission_evidence_verifications is append-only' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.admission_evidence_items i
     WHERE i.tenant_id = NEW.tenant_id
       AND i.organization_id = NEW.organization_id
       AND i.id = NEW.evidence_item_id
       AND i.receipt_state = 'RECEIVED'
  ) THEN
    RAISE EXCEPTION 'evidence must be RECEIVED before it is verified' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER admission_evidence_verifications_guard_insert
  BEFORE INSERT ON public.admission_evidence_verifications
  FOR EACH ROW EXECUTE FUNCTION public.admission_evidence_verifications_guard();

CREATE TRIGGER admission_evidence_verifications_guard_change
  BEFORE UPDATE OR DELETE ON public.admission_evidence_verifications
  FOR EACH ROW EXECUTE FUNCTION public.admission_evidence_verifications_guard();
