-- FR-008 (feature-92-tvet-placement): quarantined, purpose-bound log evidence
-- and superseding log entries.
--
-- * placement_log_evidence: a timestamped photo or document attached to one
--   exact log entry version. It starts `quarantined`; only a `released` item
--   may ever satisfy minimum evidence (no release writer exists in this round,
--   so nothing qualifies yet). `purpose` is fixed at attach time and bound to
--   the upload intent that issued `storage_path`.
-- * attachment_logbooks.supersedes_id: a correction appends a new entry row that
--   points at the entry it corrects; the prior row and its attestations stay in
--   place. One successor per entry (unique), so a chain cannot fork.

BEGIN;

ALTER TABLE public.attachment_logbooks
  ADD COLUMN IF NOT EXISTS supersedes_id uuid NULL
    REFERENCES public.attachment_logbooks(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS correction_intent_id varchar(128) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS attachment_logbooks_one_successor_key
  ON public.attachment_logbooks (tenant_id, supersedes_id)
  WHERE supersedes_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.placement_log_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  logbook_id uuid NOT NULL REFERENCES public.attachment_logbooks(id) ON DELETE RESTRICT,
  entry_version integer NOT NULL CHECK (entry_version >= 1),
  purpose varchar(32) NOT NULL CHECK (purpose IN ('timestamped_photo', 'document')),
  storage_path text NOT NULL CHECK (char_length(storage_path) BETWEEN 1 AND 512),
  scan_state varchar(16) NOT NULL DEFAULT 'quarantined'
    CHECK (scan_state IN ('quarantined', 'released', 'rejected')),
  attached_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_log_evidence_intent_key UNIQUE (tenant_id, logbook_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_placement_log_evidence_logbook
  ON public.placement_log_evidence (tenant_id, logbook_id);

ALTER TABLE public.placement_log_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_log_evidence_select_tenant" ON public.placement_log_evidence;
CREATE POLICY "placement_log_evidence_select_tenant" ON public.placement_log_evidence
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_log_evidence_insert_tenant" ON public.placement_log_evidence;
CREATE POLICY "placement_log_evidence_insert_tenant" ON public.placement_log_evidence
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

COMMIT;
