-- J118 (feature 04 FR-023): the evidence purposes are a set. The authorship guard
-- of 20261223060300 compared the recorded and published lists in order, so one
-- set written two ways counted as two different values and its author could
-- publish it. Replaces that function body only; triggers, tables and rows are
-- unchanged.
-- Forward recovery: disable the publisher callers, then replace the function in
-- a later migration. Keep the authorship rows: they are evidence of authorship.
BEGIN;
CREATE OR REPLACE FUNCTION public.admission_publication_authorship_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  publication_kind text;
  published jsonb;
BEGIN
  IF TG_TABLE_NAME = 'admission_policy_versions' THEN
    publication_kind := NEW.policy_kind;
    IF NEW.policy_kind = 'OFFER_TERMS' THEN
      published := jsonb_build_object('deadline_policy_ref', NEW.deadline_policy_ref,
        'terms_version', NEW.terms_version);
    ELSE
      published := jsonb_build_object('deadline_policy_ref', NEW.deadline_policy_ref,
        'allowed_evidence_purposes', to_jsonb(NEW.allowed_evidence_purposes));
    END IF;
  ELSIF TG_TABLE_NAME = 'admission_expiry_policy_versions' THEN
    publication_kind := 'EXPIRY';
    published := jsonb_build_object('deadline_policy_ref', NEW.deadline_policy_ref);
  ELSE
    publication_kind := 'CAPACITY';
    published := jsonb_build_object('programme_id', NEW.programme_id,
      'period_id', NEW.period_id, 'capacity', NEW.capacity);
  END IF;
  -- Containment both ways: the same keys and values, lists compared as sets.
  IF NOT EXISTS (SELECT 1 FROM public.admission_publication_authorships a
      WHERE a.tenant_id = NEW.tenant_id AND a.organization_id = NEW.organization_id
        AND a.kind = publication_kind
        AND a.content @> published AND a.content <@ published) THEN
    RAISE EXCEPTION 'admission publication has no recorded author';
  END IF;
  IF EXISTS (SELECT 1 FROM public.admission_publication_authorships a
      WHERE a.tenant_id = NEW.tenant_id AND a.organization_id = NEW.organization_id
        AND a.kind = publication_kind
        AND a.content @> published AND a.content <@ published
        AND a.authored_by = NEW.signed_by) THEN
    RAISE EXCEPTION 'admission publication author cannot publish own values';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.admission_publication_authorship_guard() FROM PUBLIC, anon, authenticated;
COMMIT;
