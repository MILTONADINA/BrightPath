-- INV-CONC-001: an active fee identity is a database fact, not a read-then-write convention.
-- Refuse ambiguous legacy data so referenced billing history is never silently deleted.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.fee_structures
    WHERE deleted_at IS NULL AND is_active IS TRUE
    GROUP BY
      tenant_id,
      COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
      academic_year_id,
      COALESCE(grade_level_id, '00000000-0000-0000-0000-000000000000'::uuid),
      lower(btrim(name)),
      lower(btrim(category))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'duplicate active fee identities block the live fee uniqueness constraint';
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_fee_structures_live_identity
  ON public.fee_structures (
    tenant_id,
    COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
    academic_year_id,
    COALESCE(grade_level_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(btrim(name)),
    lower(btrim(category))
  )
  WHERE deleted_at IS NULL AND is_active IS TRUE;
