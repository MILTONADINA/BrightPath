-- Features 67 (FR-013.a, FR-013.b) and 69 (FR-002.a): the append-only ledger of
-- discussion holds, discussion retention plans and offline quiz proof receipts.
-- Additive only: one new table. No existing row is read, written or imported.
-- Restore path: a later migration drops the table after exporting its rows.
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
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  request text NOT NULL CHECK (btrim(request) <> ''),
  drafter_id uuid NOT NULL,
  publisher_id uuid,
  draft_id uuid,
  record_ref uuid,
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_governed_records_action CHECK (
    (family = 'discussion_hold' AND action IN ('place', 'release'))
    OR (family = 'discussion_retention' AND action IN ('approve', 'withdraw'))
    OR (family = 'offline_quiz_proof' AND action IN ('record', 'withdraw'))
  ),
  CONSTRAINT lms_governed_records_publication CHECK (
    (stage = 'published') = (publisher_id IS NOT NULL AND draft_id IS NOT NULL)
  ),
  CONSTRAINT lms_governed_records_two_people CHECK (publisher_id IS NULL OR publisher_id <> drafter_id),
  CONSTRAINT lms_governed_records_window CHECK (effective_until IS NULL OR effective_until > effective_from),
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
CREATE INDEX lms_governed_records_record_idx
  ON public.lms_governed_records (tenant_id, organization_id, record_ref);

ALTER TABLE public.lms_governed_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governed_records_deny_direct ON public.lms_governed_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.lms_governed_records FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.lms_governed_records TO service_role;

CREATE TRIGGER lms_governed_records_append_only
  BEFORE UPDATE OR DELETE ON public.lms_governed_records
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_record_custody();
CREATE TRIGGER lms_governed_records_no_truncate
  BEFORE TRUNCATE ON public.lms_governed_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();
