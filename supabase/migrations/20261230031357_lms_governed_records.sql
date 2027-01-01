-- Features 67 (FR-013.a, FR-013.b) and 69 (FR-002.a): the append-only ledger of
-- discussion holds, discussion retention plans and offline quiz proof receipts.
-- Additive only: two new tables. No existing row is read, written or imported.
-- Restore path: a later migration drops both tables after exporting their rows.
CREATE TABLE public.lms_governed_records (
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('discussion_hold', 'discussion_retention', 'offline_quiz_proof')),
  chain_id text NOT NULL CHECK (btrim(chain_id) <> ''),
  version_no integer NOT NULL CHECK (version_no > 0),
  stage text NOT NULL CHECK (stage IN ('draft', 'published')),
  action text NOT NULL,
  contribution_id uuid,
  plan_key uuid,
  policy_ref varchar(200),
  profile_id varchar(64),
  proof_kind varchar(40),
  receipt_ref varchar(128),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  request_digest text NOT NULL CHECK (btrim(request_digest) <> ''),
  drafter_id uuid NOT NULL,
  publisher_id uuid,
  draft_id uuid,
  record_ref uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_governed_records_action CHECK (
    (family = 'discussion_hold' AND action IN ('place', 'release'))
    OR (family = 'discussion_retention' AND action IN ('approve', 'withdraw'))
    OR (family = 'offline_quiz_proof' AND action IN ('record', 'withdraw'))
  ),
  CONSTRAINT lms_governed_records_subject CHECK (
    (family = 'discussion_hold' AND contribution_id IS NOT NULL
      AND plan_key IS NULL AND profile_id IS NULL)
    OR (family = 'discussion_retention' AND plan_key IS NOT NULL
      AND policy_ref IS NOT NULL AND contribution_id IS NULL AND profile_id IS NULL)
    OR (family = 'offline_quiz_proof' AND profile_id IS NOT NULL
      AND proof_kind IS NOT NULL AND receipt_ref IS NOT NULL
      AND contribution_id IS NULL AND plan_key IS NULL)
  ),
  CONSTRAINT lms_governed_records_publication CHECK (
    (stage = 'published') = (publisher_id IS NOT NULL AND draft_id IS NOT NULL)
  ),
  CONSTRAINT lms_governed_records_two_people CHECK (publisher_id IS NULL OR publisher_id <> drafter_id),
  CONSTRAINT lms_governed_records_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT lms_governed_records_scope_key UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.lms_governed_records (tenant_id, organization_id, id)
);
-- One published record per version of a chain, and one publication per draft.
CREATE UNIQUE INDEX lms_governed_records_version_key
  ON public.lms_governed_records (tenant_id, organization_id, family, chain_id, version_no)
  WHERE stage = 'published';
CREATE UNIQUE INDEX lms_governed_records_draft_key
  ON public.lms_governed_records (draft_id) WHERE stage = 'published';
CREATE INDEX lms_governed_records_page_idx
  ON public.lms_governed_records (tenant_id, organization_id, family, created_at DESC, id DESC);
CREATE INDEX lms_governed_records_record_idx
  ON public.lms_governed_records (tenant_id, organization_id, record_ref);

CREATE TABLE public.lms_governed_record_items (
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  record_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  item_kind varchar(30) NOT NULL CHECK (item_kind IN ('contribution', 'safeguarding_evidence')),
  contribution_id uuid NOT NULL,
  CONSTRAINT lms_governed_record_items_key UNIQUE (tenant_id, organization_id, record_id, item_kind, contribution_id),
  FOREIGN KEY (tenant_id, organization_id, record_id)
    REFERENCES public.lms_governed_records (tenant_id, organization_id, id) ON DELETE CASCADE
);

ALTER TABLE public.lms_governed_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_governed_record_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governed_records_deny_direct ON public.lms_governed_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY lms_governed_record_items_deny_direct ON public.lms_governed_record_items
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.lms_governed_records FROM anon, authenticated, service_role;
REVOKE ALL ON TABLE public.lms_governed_record_items FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.lms_governed_records TO service_role;
GRANT SELECT, INSERT ON TABLE public.lms_governed_record_items TO service_role;

CREATE TRIGGER lms_governed_records_append_only
  BEFORE UPDATE OR DELETE ON public.lms_governed_records
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
CREATE TRIGGER lms_governed_records_no_truncate
  BEFORE TRUNCATE ON public.lms_governed_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();
CREATE TRIGGER lms_governed_record_items_append_only
  BEFORE UPDATE OR DELETE ON public.lms_governed_record_items
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
CREATE TRIGGER lms_governed_record_items_no_truncate
  BEFORE TRUNCATE ON public.lms_governed_record_items
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();
