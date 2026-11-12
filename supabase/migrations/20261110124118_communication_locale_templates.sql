-- BP-COMMS-LOCALIZATION-001 (features/feature-09 FR-005, BP-COMMS-LOCALIZATION-AC-001).
-- A school's communication templates per language. A template is only admissible
-- once a named human reviewer has signed it off (reviewed_by NOT NULL). Language
-- activation is recorded here too, so that enabling a right-to-left language is an
-- auditable decision made against the reviewed critical and recovery set.
BEGIN;

CREATE TABLE IF NOT EXISTS public.communication_locale_templates (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  language_code     text NOT NULL CHECK (language_code ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$'),
  template_key      text NOT NULL CHECK (char_length(template_key) BETWEEN 1 AND 80),
  body_text         text NOT NULL CHECK (char_length(body_text) BETWEEN 1 AND 2000),
  author_id         uuid NOT NULL,
  reviewed_by       uuid NOT NULL,
  reviewed_at       timestamptz NOT NULL DEFAULT now(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communication_locale_templates_key UNIQUE (tenant_id, language_code, template_key)
);

CREATE TABLE IF NOT EXISTS public.communication_language_activations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  language_code     text NOT NULL CHECK (language_code ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$'),
  direction         text NOT NULL CHECK (direction IN ('ltr', 'rtl')),
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL CHECK (char_length(request_digest) = 64),
  actor_id          uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communication_language_activations_intent_key UNIQUE (tenant_id, intent_id)
);

-- Both tables are append-only: a reviewed template or an activation decision is
-- evidence and cannot be rewritten or removed through the database.
CREATE OR REPLACE FUNCTION public.communication_locale_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS communication_locale_templates_guard ON public.communication_locale_templates;
CREATE TRIGGER communication_locale_templates_guard
  BEFORE UPDATE OR DELETE ON public.communication_locale_templates
  FOR EACH ROW EXECUTE FUNCTION public.communication_locale_append_only_guard();

DROP TRIGGER IF EXISTS communication_language_activations_guard ON public.communication_language_activations;
CREATE TRIGGER communication_language_activations_guard
  BEFORE UPDATE OR DELETE ON public.communication_language_activations
  FOR EACH ROW EXECUTE FUNCTION public.communication_locale_append_only_guard();

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.communication_locale_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_language_activations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS communication_locale_templates_deny_direct ON public.communication_locale_templates;
CREATE POLICY communication_locale_templates_deny_direct ON public.communication_locale_templates
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS communication_language_activations_deny_direct ON public.communication_language_activations;
CREATE POLICY communication_language_activations_deny_direct ON public.communication_language_activations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
