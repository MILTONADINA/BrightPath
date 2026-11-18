-- File name: supabase/migrations/20261112065251_79_documents_detected_type.sql
-- Feature 79 (BPB-SECURITY-CONTENT-HEADERS) FR-004 / US-79.1: record the
-- detected type beside the client label on public.documents, plus the
-- feature-73 lifecycle state, the server-derived safe name and the content
-- digest, so a mislabeled executable / script-capable / mismatched upload is
-- persisted only as an inert `quarantined` row (empty file_url) that no read
-- path publishes or serves inline.
--
-- Expand-only: four NULLABLE columns, no rewrite, no default backfill. Legacy
-- rows keep NULL (not yet under the lifecycle); the Rollout "re-detect and
-- quarantine if mismatched" batch is a separate job. public.documents is a
-- tenant-scoped table that already carries tenant_id; RLS stays enabled
-- (restated statically below; no policy is added or loosened, the backend
-- service role remains the only writer).
--
-- Rollback (forward-fix): the previous artifact never reads these columns;
-- dropping the index and the four columns restores the previous shape.
BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS lifecycle_state varchar(20) NULL,
  ADD COLUMN IF NOT EXISTS detected_mime varchar(100) NULL,
  ADD COLUMN IF NOT EXISTS safe_name varchar(255) NULL,
  ADD COLUMN IF NOT EXISTS content_digest varchar(64) NULL;

ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_lifecycle_state_check;
ALTER TABLE public.documents
  ADD CONSTRAINT documents_lifecycle_state_check
  CHECK (lifecycle_state IS NULL OR lifecycle_state IN ('reserved', 'quarantined', 'scanned_usable', 'rejected'));

ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_content_digest_check;
ALTER TABLE public.documents
  ADD CONSTRAINT documents_content_digest_check
  CHECK (content_digest IS NULL OR content_digest ~ '^[0-9a-f]{64}$');

-- A quarantined row is never publishable: it carries no file URL.
ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_quarantined_unpublished_check;
ALTER TABLE public.documents
  ADD CONSTRAINT documents_quarantined_unpublished_check
  CHECK (lifecycle_state IS DISTINCT FROM 'quarantined' OR file_url = '');

CREATE INDEX IF NOT EXISTS documents_tenant_lifecycle_quarantined_idx
  ON public.documents (tenant_id, lifecycle_state);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.documents.lifecycle_state IS
  'Feature 79/73 FileLifecycleState; NULL = not under the lifecycle (legacy or type-admitted, unscanned).';
COMMENT ON COLUMN public.documents.detected_mime IS
  'Type detected from the leading bytes, stored beside the client label (file_type).';

COMMIT;
