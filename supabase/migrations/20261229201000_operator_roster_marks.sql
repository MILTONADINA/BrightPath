-- Feature 30 FR-056: the durable order of the signed platform-operator roster.
-- One row per roster order a write path has verified; the highest is the mark,
-- so an older roster, or another roster at the same order, stays refused after
-- a restart and on every instance. Control plane, no tenant:
--   * append-only (no update, delete or truncate, for any role);
--   * one order has one digest (primary key);
--   * backend only: RLS on, a deny-all policy, nothing for anon/authenticated,
--     SELECT and INSERT for service_role.
-- Scope classes (scripts/check-migration-review.mjs):
--   platform_operator_roster_marks  CONTROL_PLANE  owner: platform operator authority; backend role-grants roster mark store only
-- history: platform_operator_roster_marks
-- Restore path: forward-only; a new append-only table with no data migration. To
--   roll back, drop the table and its trigger function in a new migration. Doing
--   so forgets the mark: an older unexpired roster would verify again, so end or
--   replace every unexpired roster first.
BEGIN;

CREATE TABLE public.platform_operator_roster_marks (
  sequence bigint PRIMARY KEY
    CONSTRAINT platform_operator_roster_marks_sequence_check
    CHECK (sequence BETWEEN 1 AND 9007199254740991),
  digest varchar(64) NOT NULL
    CONSTRAINT platform_operator_roster_marks_digest_check
    CHECK (digest ~ '^[0-9a-f]{64}$'),
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.platform_operator_roster_marks_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'platform_operator_roster_marks rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER platform_operator_roster_marks_guard
  BEFORE UPDATE OR DELETE ON public.platform_operator_roster_marks
  FOR EACH ROW EXECUTE FUNCTION public.platform_operator_roster_marks_guard();
CREATE TRIGGER platform_operator_roster_marks_truncate_guard
  BEFORE TRUNCATE ON public.platform_operator_roster_marks
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_operator_roster_marks_guard();

REVOKE ALL ON FUNCTION public.platform_operator_roster_marks_guard()
  FROM PUBLIC, anon, authenticated;

ALTER TABLE public.platform_operator_roster_marks ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_operator_roster_marks_deny_direct
  ON public.platform_operator_roster_marks
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.platform_operator_roster_marks
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.platform_operator_roster_marks TO service_role;

COMMIT;
