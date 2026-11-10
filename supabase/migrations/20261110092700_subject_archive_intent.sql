-- feature-24 FR-003 (BP-GLOBAL-AC-004): a subject archive is an effectful
-- mutation with a ZERO_OR_ONE intent contract. The archive intent and its
-- semantic digest are stored on the subject row, so a retry with the same
-- intent, actor and subject returns the first effect and a reuse for another
-- request is a conflict. Additive and nullable: existing rows stay valid, and
-- no row is deleted or rewritten.
--
-- Tenant scope: the subjects table already has RLS and tenant_id. The unique
-- constraint is tenant-scoped, so one intent cannot replay across tenants.

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS archive_intent_id uuid,
  ADD COLUMN IF NOT EXISTS archive_request_digest text
    CHECK (archive_request_digest IS NULL OR archive_request_digest ~ '^[0-9a-f]{64}$');

ALTER TABLE public.subjects
  DROP CONSTRAINT IF EXISTS subjects_tenant_archive_intent_key;

ALTER TABLE public.subjects
  ADD CONSTRAINT subjects_tenant_archive_intent_key
  UNIQUE (tenant_id, archive_intent_id);
