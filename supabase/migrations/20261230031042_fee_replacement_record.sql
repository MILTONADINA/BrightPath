-- BP-FEE-POLICY-DRAFT-001 (features/feature-19 FR-019.b): who recorded that one fee
-- replaces another, when and why, and the one new update a fee-item row allows.
-- Additive: three nullable columns on two tables and a replaced trigger function.
--
-- Restore path: revert the code first, then re-create finance_fee_items_guard_update()
-- as in 20261110124523 and drop the columns; the recorded reasons are lost, so export them.
BEGIN;

ALTER TABLE public.fee_structures
  ADD COLUMN IF NOT EXISTS lineage_reason varchar(500),
  ADD COLUMN IF NOT EXISTS lineage_recorded_by uuid,
  ADD COLUMN IF NOT EXISTS lineage_recorded_at timestamptz;
ALTER TABLE public.finance_fee_items
  ADD COLUMN IF NOT EXISTS lineage_reason varchar(500),
  ADD COLUMN IF NOT EXISTS lineage_recorded_by uuid,
  ADD COLUMN IF NOT EXISTS lineage_recorded_at timestamptz;

-- A fee-item row is immutable except the single current -> superseded step, and the
-- one-time record of what a current row replaces (no other column may move with it).
CREATE OR REPLACE FUNCTION public.finance_fee_items_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'finance_fee_items rows are append-only' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'current' AND NEW.status = 'current'
     AND OLD.lineage_id IS NULL AND NEW.lineage_id IS NOT NULL
     AND (to_jsonb(NEW) - ARRAY['lineage_id', 'lineage_reason', 'lineage_recorded_by',
            'lineage_recorded_at', 'updated_at'])
       = (to_jsonb(OLD) - ARRAY['lineage_id', 'lineage_reason', 'lineage_recorded_by',
            'lineage_recorded_at', 'updated_at']) THEN
    RETURN NEW;
  END IF;
  IF OLD.status <> 'current' OR NEW.status <> 'superseded'
     OR NEW.id <> OLD.id OR NEW.tenant_id <> OLD.tenant_id
     OR NEW.organization_id <> OLD.organization_id OR NEW.item_key <> OLD.item_key
     OR NEW.version <> OLD.version
     OR NEW.supersedes_id IS DISTINCT FROM OLD.supersedes_id
     OR NEW.academic_year_id <> OLD.academic_year_id
     OR NEW.term_id IS DISTINCT FROM OLD.term_id
     OR NEW.cohort_grade_level_id <> OLD.cohort_grade_level_id
     OR NEW.name <> OLD.name OR NEW.category <> OLD.category
     OR NEW.amount <> OLD.amount OR NEW.currency <> OLD.currency
     OR NEW.due_rule <> OLD.due_rule OR NEW.due_offset <> OLD.due_offset
     OR NEW.intent_id <> OLD.intent_id OR NEW.semantic_digest <> OLD.semantic_digest
     OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'finance_fee_items: only current -> superseded is permitted'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.finance_fee_items_guard_update() FROM PUBLIC, anon, authenticated;

COMMIT;
