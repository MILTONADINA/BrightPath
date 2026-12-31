-- SL-GRANT (features/feature-85): the capability grant lifecycle. Additive only:
-- no existing row is rewritten or backfilled. Row security and the direct-access
-- denial of 20261110124406 stay in force.
-- Forward recovery: additive columns and a guard; a wrong grant is revoked and a
-- new one recorded, never edited or deleted.
BEGIN;
ALTER TABLE public.tertiary_attendance_capability_grants
  ADD COLUMN reason text,
  ADD COLUMN intent_id uuid,
  ADD COLUMN request_digest text,
  ADD COLUMN revoked_by uuid,
  ADD COLUMN revocation_reason text,
  ADD COLUMN revoke_intent_id uuid;
-- NOT VALID: enforced for every new row; an earlier row is left as it is.
ALTER TABLE public.tertiary_attendance_capability_grants
  ADD CONSTRAINT tertiary_att_grants_attributed CHECK (
    intent_id IS NOT NULL AND request_digest IS NOT NULL
    AND reason IS NOT NULL AND length(btrim(reason)) > 0
    AND expires_at IS NOT NULL AND expires_at > granted_at) NOT VALID;
ALTER TABLE public.tertiary_attendance_capability_grants
  ADD CONSTRAINT tertiary_att_grants_revocation CHECK (
    revoked_at IS NULL OR (revoked_by IS NOT NULL AND revocation_reason IS NOT NULL
      AND length(btrim(revocation_reason)) > 0)) NOT VALID;
ALTER TABLE public.tertiary_attendance_capability_grants
  ADD CONSTRAINT tertiary_att_grants_intent_key UNIQUE (tenant_id, intent_id),
  ADD CONSTRAINT tertiary_att_grants_revoke_intent_key UNIQUE (tenant_id, revoke_intent_id);

CREATE OR REPLACE FUNCTION public.bp_tertiary_grant_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- The only permitted change is the single revocation of a live grant.
  IF TG_OP = 'UPDATE' AND OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL
    AND pg_catalog.to_jsonb(NEW) - ARRAY['revoked_at','revoked_by','revocation_reason','revoke_intent_id']
      = pg_catalog.to_jsonb(OLD) - ARRAY['revoked_at','revoked_by','revocation_reason','revoke_intent_id']
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'tertiary_attendance.grant_append_only' USING ERRCODE = 'check_violation';
END;
$$;
DROP TRIGGER IF EXISTS tertiary_att_grants_append_only ON public.tertiary_attendance_capability_grants;
CREATE TRIGGER tertiary_att_grants_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_attendance_capability_grants
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_grant_guard();
DROP TRIGGER IF EXISTS tertiary_att_grants_no_truncate ON public.tertiary_attendance_capability_grants;
CREATE TRIGGER tertiary_att_grants_no_truncate
  BEFORE TRUNCATE ON public.tertiary_attendance_capability_grants
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_grant_guard();
COMMIT;
