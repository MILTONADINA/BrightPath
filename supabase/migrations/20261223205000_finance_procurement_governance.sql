BEGIN;

-- Feature 19 FR-031/FR-032/FR-033: append-only supplier and purchase order
-- versions. Expand only: suppliers and purchase_orders are not altered, mapped,
-- backfilled or written.
-- Forward recovery: deploy this migration before the backend that reads these
-- tables. To withdraw the feature, roll the backend back and leave the tables in
-- place (they hold approval evidence); a faulty record is corrected by a new
-- published version, never by editing or dropping history.
CREATE TABLE public.finance_procurement_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('SUPPLIER','PURCHASE_ORDER')),
  record_id uuid NOT NULL,
  event_kind text NOT NULL CHECK (event_kind IN ('PUBLISH','WITHDRAW')),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  currency varchar(3),
  total_amount numeric(12,2),
  created_by uuid NOT NULL REFERENCES public.users(id),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id,id),
  UNIQUE (tenant_id, organization_id, id),
  UNIQUE (tenant_id, organization_id, created_by, intent_id),
  CHECK (
    (kind = 'SUPPLIER' AND currency IS NULL AND total_amount IS NULL)
    OR (kind = 'PURCHASE_ORDER' AND currency IS NOT NULL AND currency ~ '^[A-Z]{3}$'
        AND total_amount IS NOT NULL AND total_amount > 0)
  )
);
CREATE INDEX finance_procurement_drafts_page_idx
  ON public.finance_procurement_drafts(tenant_id,organization_id,created_at DESC,id DESC);

CREATE TABLE public.finance_procurement_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('SUPPLIER','PURCHASE_ORDER')),
  record_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  draft_id uuid NOT NULL,
  supersedes_id uuid,
  event_kind text NOT NULL CHECK (event_kind IN ('PUBLISH','WITHDRAW')),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  currency varchar(3),
  total_amount numeric(12,2),
  po_number varchar(100),
  effective_from timestamptz NOT NULL,
  drafted_by uuid NOT NULL REFERENCES public.users(id),
  created_by uuid NOT NULL REFERENCES public.users(id),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (created_by <> drafted_by),
  CHECK ((version = 1) = (supersedes_id IS NULL)),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id,id),
  FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.finance_procurement_drafts(tenant_id,organization_id,id),
  FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.finance_procurement_versions(tenant_id,organization_id,id),
  UNIQUE (tenant_id, organization_id, id),
  UNIQUE (tenant_id, organization_id, record_id, version),
  UNIQUE (tenant_id, organization_id, created_by, intent_id),
  UNIQUE (draft_id),
  UNIQUE (supersedes_id)
);
CREATE INDEX finance_procurement_versions_read_idx
  ON public.finance_procurement_versions(tenant_id,kind,record_id,version DESC);
CREATE UNIQUE INDEX finance_procurement_order_number_key
  ON public.finance_procurement_versions(tenant_id,po_number)
  WHERE kind = 'PURCHASE_ORDER' AND version = 1;

-- The database, not the caller, computes an order total from exact decimal text.
CREATE FUNCTION public.finance_procurement_draft_total() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.kind <> 'PURCHASE_ORDER' THEN
    NEW.total_amount := NULL;
    RETURN NEW;
  END IF;
  IF jsonb_typeof(NEW.content->'lines') IS DISTINCT FROM 'array' OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(NEW.content->'lines') AS line
    WHERE COALESCE(line->>'quantity','') !~ '^[1-9][0-9]{0,8}$'
       OR COALESCE(line->>'unit_price','') !~ '^(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?$'
  ) THEN
    RAISE EXCEPTION 'purchase order line is not exact' USING ERRCODE = '23514';
  END IF;
  SELECT SUM((line->>'quantity')::numeric * (line->>'unit_price')::numeric)
    INTO NEW.total_amount
    FROM jsonb_array_elements(NEW.content->'lines') AS line;
  RETURN NEW;
END;
$$;
CREATE TRIGGER finance_procurement_drafts_total BEFORE INSERT
  ON public.finance_procurement_drafts
  FOR EACH ROW EXECUTE FUNCTION public.finance_procurement_draft_total();

-- A publication cannot alter what was drafted: every drafted column is copied.
CREATE FUNCTION public.finance_procurement_copy_draft() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  draft public.finance_procurement_drafts%ROWTYPE;
BEGIN
  SELECT * INTO draft FROM public.finance_procurement_drafts
    WHERE id = NEW.draft_id AND tenant_id = NEW.tenant_id
      AND organization_id = NEW.organization_id;
  NEW.kind := draft.kind;
  NEW.record_id := draft.record_id;
  NEW.event_kind := draft.event_kind;
  NEW.content := draft.content;
  NEW.currency := draft.currency;
  NEW.total_amount := draft.total_amount;
  NEW.drafted_by := draft.created_by;
  NEW.po_number := draft.content->>'po_number';
  RETURN NEW;
END;
$$;
CREATE TRIGGER finance_procurement_versions_copy BEFORE INSERT
  ON public.finance_procurement_versions
  FOR EACH ROW EXECUTE FUNCTION public.finance_procurement_copy_draft();

CREATE FUNCTION public.finance_procurement_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'finance procurement history is append-only' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER finance_procurement_drafts_immutable BEFORE UPDATE OR DELETE
  ON public.finance_procurement_drafts FOR EACH ROW EXECUTE FUNCTION public.finance_procurement_append_only();
CREATE TRIGGER finance_procurement_drafts_no_truncate BEFORE TRUNCATE
  ON public.finance_procurement_drafts FOR EACH STATEMENT EXECUTE FUNCTION public.finance_procurement_append_only();
CREATE TRIGGER finance_procurement_versions_immutable BEFORE UPDATE OR DELETE
  ON public.finance_procurement_versions FOR EACH ROW EXECUTE FUNCTION public.finance_procurement_append_only();
CREATE TRIGGER finance_procurement_versions_no_truncate BEFORE TRUNCATE
  ON public.finance_procurement_versions FOR EACH STATEMENT EXECUTE FUNCTION public.finance_procurement_append_only();

ALTER TABLE public.finance_procurement_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_procurement_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_procurement_drafts, public.finance_procurement_versions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.finance_procurement_drafts, public.finance_procurement_versions TO service_role;
CREATE POLICY finance_procurement_drafts_deny_direct ON public.finance_procurement_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY finance_procurement_versions_deny_direct ON public.finance_procurement_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
