-- BPB-ALUMNI-CONTRIBUTION-MODEL (features/feature-44-alumni-contribution-model.md)
-- FR-008 / US-44.4: independently evidenced in-kind completion and a corrected
-- custody outcome that retains the original provenance.
--
-- 1. in_kind_custody_completions: one completion per acceptance version, carrying
--    its own evidence reference (never the offer or the acceptance itself).
-- 2. in_kind_acceptance_versions gains corrects_version_no and correction_reason.
--    A correction is a NEW appended acceptance version that points at the version
--    it corrects; the original row is never edited.
--
-- Both tables are tenant-scoped (tenant_id) and have RLS enabled.

ALTER TABLE public.in_kind_acceptance_versions
  ADD COLUMN IF NOT EXISTS corrects_version_no integer,
  ADD COLUMN IF NOT EXISTS correction_reason text;

ALTER TABLE public.in_kind_acceptance_versions
  DROP CONSTRAINT IF EXISTS in_kind_acceptance_versions_correction_shape;
ALTER TABLE public.in_kind_acceptance_versions
  ADD CONSTRAINT in_kind_acceptance_versions_correction_shape CHECK (
    (corrects_version_no IS NULL AND correction_reason IS NULL)
    OR (
      corrects_version_no IS NOT NULL
      AND corrects_version_no > 0
      AND corrects_version_no < version_no
      AND correction_reason IS NOT NULL
      AND length(correction_reason) BETWEEN 1 AND 500
    )
  );

-- ============================================================
-- in_kind_custody_completions
-- ============================================================
CREATE TABLE IF NOT EXISTS public.in_kind_custody_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  contribution_family_id uuid NOT NULL REFERENCES public.alumni_contribution_families(id) ON DELETE CASCADE,
  acceptance_version_no integer NOT NULL CHECK (acceptance_version_no > 0),
  evidence_reference text NOT NULL CHECK (length(evidence_reference) BETWEEN 1 AND 255),
  custody_outcome text NOT NULL CHECK (custody_outcome IN ('received', 'partially_received')),
  completed_by_user_id uuid,
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  completed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT in_kind_custody_completions_one_per_acceptance UNIQUE (contribution_family_id, acceptance_version_no),
  CONSTRAINT in_kind_custody_completions_intent UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_in_kind_custody_completions_tenant
  ON public.in_kind_custody_completions (tenant_id);

ALTER TABLE public.in_kind_custody_completions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "in_kind_custody_completions_select_tenant" ON public.in_kind_custody_completions;
CREATE POLICY "in_kind_custody_completions_select_tenant" ON public.in_kind_custody_completions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "in_kind_custody_completions_insert_tenant" ON public.in_kind_custody_completions;
CREATE POLICY "in_kind_custody_completions_insert_tenant" ON public.in_kind_custody_completions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "in_kind_custody_completions_delete_tenant" ON public.in_kind_custody_completions;
CREATE POLICY "in_kind_custody_completions_delete_tenant" ON public.in_kind_custody_completions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
