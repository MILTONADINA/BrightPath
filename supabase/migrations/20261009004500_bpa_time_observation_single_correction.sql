-- ============================================================================
-- Migration: one correction per time observation (feature 43, BPA-WORK-AND-LEAVE)
-- Date: 2026-10-09
--
-- time_observations is append-only and a correction is a NEW row that names the
-- observation it corrects. The API serialises concurrent corrections with a row
-- lock, but a writer that bypasses the API could insert two competing
-- replacements of the same observation. This partial unique index makes the
-- database refuse the second one, so "already corrected" does not depend on the
-- caller taking the lock.
--
-- Additive: no data is rewritten. time_observations ships in the immediately
-- preceding migration of this feature, so it holds no duplicate to conflict.
--
-- Rollback (reversible; data is not touched):
--   DROP INDEX IF EXISTS public.time_observations_one_correction_uq;
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS time_observations_one_correction_uq
  ON public.time_observations (tenant_id, staff_id, corrects_id)
  WHERE corrects_id IS NOT NULL;
