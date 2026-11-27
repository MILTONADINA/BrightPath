-- BP-BLUEPRINT-0670-001 (feature 63, FR-007 / migration step 2): relabel the
-- legacy automatic at-risk alerts as review-required support cues.
--   * every migrated cue starts SUGGESTED and is never CONFIRMED_BY_HUMAN;
--   * the school leaf comes from the learner (students.organization_id, NOT
--     NULL in the baseline), because risk_alerts has no school column;
--   * the legacy risk_alerts rows are left untouched, so the step is reversible
--     until the contract step;
--   * re-running the file is idempotent (guarded DDL, ON CONFLICT DO NOTHING).
BEGIN;

ALTER TABLE public.support_cues
  ADD COLUMN IF NOT EXISTS legacy_risk_alert_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'support_cues_legacy_alert_key'
  ) THEN
    ALTER TABLE public.support_cues
      ADD CONSTRAINT support_cues_legacy_alert_key
      UNIQUE (tenant_id, legacy_risk_alert_id);
  END IF;
END
$$;

INSERT INTO public.support_cues (
  tenant_id,
  organization_id,
  student_id,
  reason_codes,
  sources,
  missing_sources,
  limits,
  state,
  legacy_risk_alert_id
)
SELECT
  ra.tenant_id,
  s.organization_id,
  ra.student_id,
  ARRAY['LEGACY_SIGNAL'],
  '["legacy_rule"]'::jsonb,
  '[]'::jsonb,
  'Migrated from an automatic legacy risk alert. It is a prompt for human review, not a finding about the learner.',
  'SUGGESTED',
  ra.id
FROM public.risk_alerts ra
JOIN public.students s
  ON s.id = ra.student_id
 AND s.tenant_id = ra.tenant_id
ON CONFLICT ON CONSTRAINT support_cues_legacy_alert_key DO NOTHING;

COMMIT;
