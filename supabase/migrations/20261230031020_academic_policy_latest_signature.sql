-- FR-025: each id identifies one immutable review copy. Legacy signatures
-- remain valid; an unsigned legacy copy requires a newly authored version.
BEGIN;
CREATE FUNCTION public.guard_academic_policy_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.signed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Save a new draft before signing.' USING ERRCODE = '23514';
    END IF;
    -- Saving and signing must write the SAME row, not merely read the same
    -- maximum under two serializable snapshots. A waiting signer either sees
    -- the supersession or gets a serialization failure. Never retire the
    -- current signed policy here; only the next signature may do that.
    UPDATE public.academic_publication_policies
       SET superseded_at = now()
     WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
       AND version < NEW.version AND signed_at IS NULL AND superseded_at IS NULL;
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - ARRAY['signed_at','signed_by','superseded_at']) IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['signed_at','signed_by','superseded_at']) THEN
    RAISE EXCEPTION 'The policy changed. Save a new draft.' USING ERRCODE = '23514';
  END IF;
  IF OLD.signed_at IS NOT NULL AND
     (NEW.signed_at, NEW.signed_by) IS DISTINCT FROM (OLD.signed_at, OLD.signed_by) THEN
    RAISE EXCEPTION 'This policy is already signed.' USING ERRCODE = '23514';
  END IF;
  IF OLD.superseded_at IS NOT NULL AND NEW.superseded_at IS DISTINCT FROM OLD.superseded_at THEN
    RAISE EXCEPTION 'A superseded policy cannot be reopened.' USING ERRCODE = '23514';
  END IF;
  IF OLD.signed_at IS NULL AND NEW.signed_at IS NOT NULL THEN
    IF OLD.drafted_by IS NULL THEN
      RAISE EXCEPTION 'The author is unknown. Save a new draft.' USING ERRCODE = '23514';
    END IF;
    IF NEW.signed_by = OLD.drafted_by THEN
      RAISE EXCEPTION 'Another person must sign this draft.' USING ERRCODE = '23514';
    END IF;
    IF NEW.superseded_at IS NOT NULL OR EXISTS (
      SELECT 1 FROM public.academic_publication_policies
       WHERE tenant_id = OLD.tenant_id AND organization_id = OLD.organization_id
         AND version > OLD.version
    ) THEN
      RAISE EXCEPTION 'Only the newest draft can be signed.' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_academic_policy_version() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_academic_policy_version
BEFORE INSERT OR UPDATE ON public.academic_publication_policies
FOR EACH ROW EXECUTE FUNCTION public.guard_academic_policy_version();
COMMIT;
