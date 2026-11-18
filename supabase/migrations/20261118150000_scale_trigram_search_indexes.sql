-- SCALE-3 (INV-SCALE-002, API_DESIGN_SPEC pagination/search): case-insensitive
-- lookups on growing tables used by FIRST_SCHOOL_PORTAL_V1 compile to ILIKE,
-- which no btree index serves, so each one scanned the whole table:
--   * public.users.email     — recovery request (BP-IDENTITY-RECOVERY-001, an
--     unauthenticated endpoint) and invitation setup-link resolution
--     (BP-INVITATION-ISSUE-001) match `email ILIKE <mailbox>`;
--   * public.assessments.name — the portal assessment list search
--     (`name ILIKE %term%`), a table that grows every term.
-- A pg_trgm GIN index serves ILIKE equality and infix patterns alike. Additive
-- only: no earlier migration is edited, no data changes.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

CREATE INDEX IF NOT EXISTS idx_users_email_trgm
  ON public.users USING gin (email extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_assessments_name_trgm
  ON public.assessments USING gin (name extensions.gin_trgm_ops);

COMMIT;
