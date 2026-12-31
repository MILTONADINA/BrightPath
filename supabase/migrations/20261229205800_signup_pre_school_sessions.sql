-- PRE_PRINCIPAL/PUBLICATION custody only. These rows are not principals and
-- cannot authenticate any school operation. Opaque handles are never stored.
-- Forward recovery: custody rows expire; a failed ceremony starts a new one.
-- Scope classes:
--   signup_pre_school_sessions  PROVISIONING owner: self sign-up custody
BEGIN;
CREATE TABLE public.signup_pre_school_sessions (
  id uuid PRIMARY KEY,
  handle_hash text NOT NULL UNIQUE,
  policy_version text NOT NULL REFERENCES public.self_signup_policies(version),
  stage text NOT NULL CHECK (stage IN ('register','registering','confirm_email','school_details','consumed')),
  challenge_id uuid,
  subject_id uuid,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (expires_at > created_at),
  CHECK (stage NOT IN ('confirm_email','school_details','consumed') OR challenge_id IS NOT NULL),
  CHECK (stage NOT IN ('school_details','consumed') OR subject_id IS NOT NULL)
);
COMMENT ON TABLE public.signup_pre_school_sessions IS
  'PRE_PRINCIPAL/PUBLICATION: server-issued signup intent custody; exact handle only; never a BFF school principal';
ALTER TABLE public.signup_pre_school_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY signup_pre_school_sessions_deny_direct ON public.signup_pre_school_sessions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.signup_pre_school_sessions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT,INSERT,UPDATE ON public.signup_pre_school_sessions TO service_role;
CREATE FUNCTION public.signup_pre_school_session_transition() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.stage='consumed' OR ROW(NEW.id,NEW.handle_hash,NEW.policy_version,NEW.expires_at,NEW.created_at)
    IS DISTINCT FROM ROW(OLD.id,OLD.handle_hash,OLD.policy_version,OLD.expires_at,OLD.created_at)
    OR NEW.revision <> OLD.revision+1 OR NOT (
      (OLD.stage='register' AND NEW.stage='registering') OR
      (OLD.stage='registering' AND NEW.stage IN ('register','confirm_email')) OR
      (OLD.stage='confirm_email' AND NEW.stage='school_details') OR
      (OLD.stage='school_details' AND NEW.stage='consumed'))
    OR (OLD.challenge_id IS NOT NULL AND NEW.challenge_id IS DISTINCT FROM OLD.challenge_id)
    OR (OLD.subject_id IS NOT NULL AND NEW.subject_id IS DISTINCT FROM OLD.subject_id)
  THEN RAISE EXCEPTION 'SIGNUP_CUSTODY_TRANSITION_REFUSED' USING ERRCODE='42501'; END IF;
  IF NEW.stage='school_details' AND NOT EXISTS (
    SELECT 1 FROM public.self_signup_registrations r JOIN auth.users u ON u.id=r.subject_id
    WHERE r.challenge_id=NEW.challenge_id AND r.subject_id=NEW.subject_id AND r.state='confirmed'
      AND r.verified_at IS NOT NULL AND u.email_confirmed_at IS NOT NULL AND lower(btrim(u.email))=r.email
  ) THEN RAISE EXCEPTION 'SIGNUP_CONFIRMED_PERSON_REQUIRED' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.signup_pre_school_session_transition() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER signup_pre_school_session_transition BEFORE UPDATE ON public.signup_pre_school_sessions
  FOR EACH ROW EXECUTE FUNCTION public.signup_pre_school_session_transition();
COMMIT;
