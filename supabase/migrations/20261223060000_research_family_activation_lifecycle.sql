-- Feature 77 FR-025 to FR-027 (BPB-RESEARCH-SUPERVISION): research family
-- activation lifecycle. Activation and revocation are both appends.
--
-- Expand-only. research_family_activations gains who, why and which intent
-- (nullable, so rows already there are neither rewritten nor validated), and
-- research_family_activation_revocations records each revocation. From here a new
-- activation row must be in the append form and both tables refuse UPDATE, DELETE
-- and TRUNCATE. Scope: tenant_id and the ADR-006 leaf organization_id, RLS on,
-- anon and authenticated revoked; the backend predicates both explicitly.
--
-- Restore path: additive. Reversal is a later migration that drops, in this
-- order, research_family_activation_revocations, the two triggers on
-- research_family_activations, its three new constraints and three new columns,
-- and the trigger function. Activations and revocations written after apply are
-- lost by that removal, so export them first: dropping revocations makes a
-- revoked family read as active again.
BEGIN;

ALTER TABLE public.research_family_activations
  ADD COLUMN activated_by UUID,
  ADD COLUMN reason TEXT,
  ADD COLUMN intent_id UUID;

ALTER TABLE public.research_family_activations
  ADD CONSTRAINT research_family_activations_scope_key
    UNIQUE (tenant_id, organization_id, id),
  ADD CONSTRAINT research_family_activations_intent_key
    UNIQUE (tenant_id, intent_id),
  ADD CONSTRAINT research_family_activations_append_form_check CHECK (
    activated_by IS NOT NULL AND intent_id IS NOT NULL AND revoked_at IS NULL
    AND reason IS NOT NULL AND length(btrim(reason)) > 0
    AND char_length(reason) <= 500
  ) NOT VALID;

CREATE TABLE public.research_family_activation_revocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  activation_id UUID NOT NULL,
  revoked_by UUID NOT NULL,
  reason TEXT NOT NULL,
  intent_id UUID NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT research_family_activation_revocations_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_family_activation_revocations_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_family_activation_revocations_activation_fkey
    FOREIGN KEY (tenant_id, organization_id, activation_id)
    REFERENCES public.research_family_activations(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT research_family_activation_revocations_once_key
    UNIQUE (tenant_id, organization_id, activation_id),
  CONSTRAINT research_family_activation_revocations_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT research_family_activation_revocations_reason_check
    CHECK (length(btrim(reason)) > 0 AND char_length(reason) <= 500)
);

ALTER TABLE public.research_family_activation_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_family_activation_revocations FROM anon, authenticated;
CREATE POLICY research_family_activation_revocations_deny_direct
  ON public.research_family_activation_revocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
GRANT SELECT, INSERT ON TABLE public.research_family_activation_revocations TO service_role;

-- A row may still leave with its tenant: that delete arrives from inside the
-- foreign-key trigger (trigger depth > 1). Any direct change is refused.
CREATE FUNCTION public.research_family_activation_history_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'RESEARCH_FAMILY_ACTIVATION_APPEND_ONLY: % %', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.research_family_activation_history_append_only()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.research_family_activation_history_append_only()
  TO service_role;

CREATE TRIGGER research_family_activations_append_only
  BEFORE UPDATE OR DELETE ON public.research_family_activations
  FOR EACH ROW EXECUTE FUNCTION public.research_family_activation_history_append_only();
CREATE TRIGGER research_family_activations_no_truncate
  BEFORE TRUNCATE ON public.research_family_activations
  FOR EACH STATEMENT EXECUTE FUNCTION public.research_family_activation_history_append_only();
CREATE TRIGGER research_family_activation_revocations_append_only
  BEFORE UPDATE OR DELETE ON public.research_family_activation_revocations
  FOR EACH ROW EXECUTE FUNCTION public.research_family_activation_history_append_only();
CREATE TRIGGER research_family_activation_revocations_no_truncate
  BEFORE TRUNCATE ON public.research_family_activation_revocations
  FOR EACH STATEMENT EXECUTE FUNCTION public.research_family_activation_history_append_only();

COMMIT;
