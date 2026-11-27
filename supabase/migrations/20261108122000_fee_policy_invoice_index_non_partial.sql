-- BP-FEE-POLICY-DRAFT-001 schema parity, from the PR #438 review (database lens).
-- 20261107120310 created idx_invoices_fee_policy_version as a PARTIAL index
-- (WHERE fee_policy_version_id IS NOT NULL). Prisma cannot express a partial index,
-- so backend/prisma/schema.prisma declares a plain index on the same column, and the
-- migration replay drift gate reported the partial index as missing. Rebuild it as a
-- plain index over the same column: the lookup it serves is unchanged. Additive to
-- 20261107120310, which is left unchanged.
BEGIN;

DROP INDEX IF EXISTS public.idx_invoices_fee_policy_version;
CREATE INDEX IF NOT EXISTS idx_invoices_fee_policy_version
  ON public.invoices (fee_policy_version_id);

COMMIT;
