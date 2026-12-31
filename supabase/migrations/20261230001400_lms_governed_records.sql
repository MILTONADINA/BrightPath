-- Features 67 (FR-013.a, FR-013.b) and 69 (FR-002.a): the append-only ledger of
-- discussion holds, discussion retention plans and offline quiz proof receipts.
-- Additive only: two new tables. No existing row is read, written or imported.
-- Restore path: a later migration drops public.lms_governed_record_items, then
-- public.lms_governed_records and the two item functions below, after exporting
-- the rows.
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
  hold_ref text,
  plan_key uuid,
  policy_ref text,
  profile_id text,
  proof_kind text,
  receipt_ref text,
  item_count integer NOT NULL DEFAULT 0 CHECK (item_count BETWEEN 0 AND 500),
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
  CONSTRAINT lms_governed_records_content CHECK (
    (family = 'discussion_hold' AND contribution_id IS NOT NULL
      AND btrim(coalesce(hold_ref, '')) <> '' AND item_count = 0
      AND num_nonnulls(plan_key, policy_ref, profile_id, proof_kind, receipt_ref) = 0)
    OR (family = 'discussion_retention' AND plan_key IS NOT NULL
      AND btrim(coalesce(policy_ref, '')) <> '' AND item_count >= 1
      AND num_nonnulls(contribution_id, hold_ref, profile_id, proof_kind, receipt_ref) = 0)
    OR (family = 'offline_quiz_proof' AND btrim(coalesce(profile_id, '')) <> ''
      AND btrim(coalesce(receipt_ref, '')) <> '' AND item_count = 0
      AND coalesce(proof_kind IN ('leakage_integrity_threat_model', 'authoritative_timing',
        'bounded_attempt_package', 'anti_replay', 'crash_recovery', 'clock_tamper', 'reconciliation'), false)
      AND num_nonnulls(contribution_id, hold_ref, plan_key, policy_ref) = 0)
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

-- The items of a retention plan. One row per item, written with their record.
CREATE TABLE public.lms_governed_record_items (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  record_id uuid NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  item_kind text NOT NULL CHECK (item_kind IN ('contribution', 'safeguarding_evidence')),
  contribution_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  CONSTRAINT lms_governed_record_items_pkey PRIMARY KEY (tenant_id, organization_id, record_id, position),
  CONSTRAINT lms_governed_record_items_identity_key
    UNIQUE (tenant_id, organization_id, record_id, item_kind, contribution_id),
  FOREIGN KEY (tenant_id, organization_id, record_id)
    REFERENCES public.lms_governed_records (tenant_id, organization_id, id) ON DELETE CASCADE
);
ALTER TABLE public.lms_governed_record_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governed_record_items_deny_direct ON public.lms_governed_record_items
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.lms_governed_record_items FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.lms_governed_record_items TO service_role;

CREATE TRIGGER lms_governed_record_items_append_only
  BEFORE UPDATE OR DELETE ON public.lms_governed_record_items
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_record_custody();
CREATE TRIGGER lms_governed_record_items_no_truncate
  BEFORE TRUNCATE ON public.lms_governed_record_items
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

-- A stored record's items are complete and closed: positions stay below the
-- declared count, and the count is met when the writing transaction commits.
CREATE FUNCTION public.bp_lms_governed_item_position() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.lms_governed_records r
    WHERE r.tenant_id = NEW.tenant_id AND r.organization_id = NEW.organization_id
      AND r.id = NEW.record_id AND NEW.position < r.item_count
      AND r.version_no = NEW.version_no AND r.operation_id = NEW.operation_id
  ) THEN
    RAISE EXCEPTION 'lms.append_only' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_lms_governed_item_position() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER lms_governed_record_items_position
  BEFORE INSERT ON public.lms_governed_record_items
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_governed_item_position();

CREATE FUNCTION public.bp_lms_governed_items_complete() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (SELECT count(*) FROM public.lms_governed_record_items i
      WHERE i.tenant_id = NEW.tenant_id AND i.organization_id = NEW.organization_id
        AND i.record_id = NEW.id) <> NEW.item_count THEN
    RAISE EXCEPTION 'lms.governed_records.items_incomplete' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_lms_governed_items_complete() FROM PUBLIC, anon, authenticated;
CREATE CONSTRAINT TRIGGER lms_governed_records_items_complete
  AFTER INSERT ON public.lms_governed_records
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_governed_items_complete();
