-- PROVISIONAL J147 / feature 86. Review: tenant and school scoped, no client access or backfill.
-- SL-GRANT (features/feature-85): the capability grant lifecycle. Additive only:
-- no existing row is rewritten or backfilled. Row security and the direct-access
-- denial of 20261110124406 stay in force.
-- Forward recovery: additive columns and a guard; a wrong grant is revoked and a
-- new one recorded, never edited or deleted.
BEGIN;
ALTER TABLE public.tertiary_attendance_capability_grants
  ADD COLUMN section_id uuid,
  ADD COLUMN proposed_by uuid,
  ADD COLUMN approval_intent_id uuid,
  ADD COLUMN approval_digest text,
  ADD COLUMN revoke_digest text,
  ADD COLUMN reason text,
  ADD COLUMN intent_id uuid,
  ADD COLUMN request_digest text,
  ADD COLUMN revoked_by uuid,
  ADD COLUMN revocation_reason text,
  ADD COLUMN revoke_intent_id uuid;
-- Check attribution on INSERT, not on UPDATE: a NOT VALID check would
-- prevent revocation of earlier grants lacking proposal metadata.
ALTER TABLE public.tertiary_attendance_capability_grants
  ADD CONSTRAINT tertiary_att_grants_approval_intent_key UNIQUE (tenant_id, approval_intent_id),
  ADD CONSTRAINT tertiary_att_grants_intent_key UNIQUE (tenant_id, intent_id),
  ADD CONSTRAINT tertiary_att_grants_revoke_intent_key UNIQUE (tenant_id, revoke_intent_id);

CREATE FUNCTION public.bp_tertiary_grant_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.intent_id IS NULL OR NEW.request_digest IS NULL OR NEW.reason IS NULL
       OR btrim(NEW.reason) = '' OR NEW.revoked_at IS NOT NULL
       OR NEW.expires_at IS NULL OR NEW.expires_at <= NEW.granted_at THEN
      RAISE EXCEPTION 'tertiary_attendance.grant_attribution' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.capability = 'tertiary.attendance.record.commit' THEN
      IF NEW.proposed_by IS NULL OR NEW.proposed_by IN (NEW.granted_by, NEW.user_id)
         OR NEW.approval_intent_id IS NULL OR NEW.approval_digest IS NULL
         OR NOT EXISTS (SELECT 1 FROM public.tertiary_offering_sections s
           WHERE s.tenant_id = NEW.tenant_id AND s.organization_id = NEW.organization_id
             AND s.id = NEW.section_id) THEN
        RAISE EXCEPTION 'tertiary_attendance.section_approval' USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  -- The only permitted change is the single revocation of a live grant.
  IF TG_OP = 'UPDATE' AND OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL
    AND NEW.revoked_by IS NOT NULL AND NEW.revocation_reason IS NOT NULL
    AND btrim(NEW.revocation_reason) <> '' AND NEW.revoke_intent_id IS NOT NULL
    AND NEW.revoke_digest IS NOT NULL
    AND pg_catalog.to_jsonb(NEW) - ARRAY['revoked_at','revoked_by','revocation_reason','revoke_intent_id','revoke_digest']
      = pg_catalog.to_jsonb(OLD) - ARRAY['revoked_at','revoked_by','revocation_reason','revoke_intent_id','revoke_digest']
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'tertiary_attendance.grant_append_only' USING ERRCODE = 'check_violation';
END;
$$;
CREATE TRIGGER tertiary_att_grants_append_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.tertiary_attendance_capability_grants
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_grant_guard();
CREATE TRIGGER tertiary_att_grants_no_truncate
  BEFORE TRUNCATE ON public.tertiary_attendance_capability_grants
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_grant_guard();
COMMIT;
