-- J165: a policy intent no longer holds a JSON snapshot of its answer. The
-- snapshot carried a status, and status is never held in JSON (feature-14
-- FR-008). A replay is rebuilt from the version row, the intent's operation
-- (which fixes the status answered) and the interval end below; the school
-- record references come from the replayed request, which must match the stored
-- request digest.
-- Additive: no row is changed. `result` is retired: kept, now nullable, with no
-- writer; dropping it is a later reviewed contraction. version_id has no
-- default, so a table that already holds intents refuses this migration instead
-- of inventing values; the table is new in this same piece and no route that
-- writes it is enabled.
-- Forward recovery: repair forward. Before any intent is recorded, reversal may
-- drop progression_policy_intents_version_idx, the foreign key, version_id and
-- answered_effective_to, and set result NOT NULL again.
BEGIN;
ALTER TABLE public.progression_policy_intents
  ADD COLUMN version_id uuid NOT NULL,
  ADD COLUMN answered_effective_to date,
  ALTER COLUMN result DROP NOT NULL,
  ADD CONSTRAINT progression_policy_intents_version_fk
    FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.progression_policy_versions(tenant_id, organization_id, id)
    ON DELETE RESTRICT;
CREATE INDEX progression_policy_intents_version_idx
  ON public.progression_policy_intents (tenant_id, organization_id, version_id);
COMMIT;
