-- FR-009 / US-60.1 (feature 60, conduct and due process).
-- An investigator assignment binds the conduct policy version that was in
-- force for the case school when the investigator was assigned. The service
-- refuses an assignment with no triaged allegation or no active policy version
-- before any write. The new column is nullable only so that assignment rows
-- written before this migration stay valid: the NOT VALID check below is
-- enforced for every new row but does not re-check existing rows.
-- The reference is a composite same-tenant, same-school foreign key.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS conduct_policy_versions_scope_key
  ON public.conduct_policy_versions (id, tenant_id, organization_id);

ALTER TABLE public.conduct_investigations
  ADD COLUMN IF NOT EXISTS policy_version_id uuid;

ALTER TABLE public.conduct_investigations
  DROP CONSTRAINT IF EXISTS conduct_investigations_policy_version_fk;
ALTER TABLE public.conduct_investigations
  ADD CONSTRAINT conduct_investigations_policy_version_fk
    FOREIGN KEY (policy_version_id, tenant_id, organization_id)
    REFERENCES public.conduct_policy_versions (id, tenant_id, organization_id);

ALTER TABLE public.conduct_investigations
  DROP CONSTRAINT IF EXISTS conduct_investigations_policy_version_required;
ALTER TABLE public.conduct_investigations
  ADD CONSTRAINT conduct_investigations_policy_version_required
    CHECK (policy_version_id IS NOT NULL) NOT VALID;

CREATE INDEX IF NOT EXISTS idx_conduct_investigations_policy_version
  ON public.conduct_investigations (tenant_id, policy_version_id);

COMMIT;
