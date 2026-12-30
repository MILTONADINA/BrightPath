-- Feature 30 FR-062: who drafted exactly what a platform approval takes (locale
-- evidence, a signal inventory, a release manifest). The approval compares the
-- approver with these rows, so they are the separation-of-duty evidence.
-- Control plane, no tenant:
--   * append-only (no update, delete or truncate, for any role);
--   * the drafter is required;
--   * backend only: RLS on, a deny-all policy, nothing for anon/authenticated,
--     SELECT and INSERT for service_role.
-- Scope classes (scripts/check-migration-review.mjs):
--   platform_operator_drafts  CONTROL_PLANE  owner: platform operator authority; backend cohort-profiles drafts service only
-- history: platform_operator_drafts
-- Restore path: forward-only; a new append-only table with no data migration. To
--   roll back, drop the table and its trigger function in a new migration. Doing
--   so removes the drafter of every stored item, so every approval that needs one
--   refuses until it is drafted again.
BEGIN;

CREATE TABLE public.platform_operator_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL
    CONSTRAINT platform_operator_drafts_kind_check
    CHECK (kind IN ('LOCALE_EVIDENCE', 'SIGNAL_INVENTORY', 'RELEASE_MANIFEST')),
  content_digest varchar(64) NOT NULL
    CONSTRAINT platform_operator_drafts_content_digest_check
    CHECK (content_digest ~ '^[0-9a-f]{64}$'),
  content text NOT NULL
    CONSTRAINT platform_operator_drafts_content_check
    CHECK (octet_length(content) BETWEEN 2 AND 1048576),
  drafted_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL
    CONSTRAINT platform_operator_drafts_intent_key UNIQUE,
  request_digest varchar(64) NOT NULL
    CONSTRAINT platform_operator_drafts_request_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_platform_operator_drafts_content
  ON public.platform_operator_drafts (kind, content_digest, drafted_by);

CREATE OR REPLACE FUNCTION public.platform_operator_drafts_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'platform_operator_drafts rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER platform_operator_drafts_guard
  BEFORE UPDATE OR DELETE ON public.platform_operator_drafts
  FOR EACH ROW EXECUTE FUNCTION public.platform_operator_drafts_guard();
CREATE TRIGGER platform_operator_drafts_truncate_guard
  BEFORE TRUNCATE ON public.platform_operator_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_operator_drafts_guard();

REVOKE ALL ON FUNCTION public.platform_operator_drafts_guard()
  FROM PUBLIC, anon, authenticated;

ALTER TABLE public.platform_operator_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_operator_drafts_deny_direct
  ON public.platform_operator_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.platform_operator_drafts
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.platform_operator_drafts TO service_role;

COMMIT;
