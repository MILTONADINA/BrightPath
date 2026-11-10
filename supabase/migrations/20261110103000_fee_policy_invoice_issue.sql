-- BP-FEE-INVOICE-ISSUE-001 / INV-MONEY-019 (M2, first school portal v1).
-- An invoice line issued from a published fee policy version pins that version,
-- so the line's origin is recorded beside its amount. The composite key keeps the
-- pin inside the same tenant. Published versions are immutable (see
-- 20261107120300_fee_policy_versions.sql), so the pinned version never changes.
BEGIN;

ALTER TABLE public.invoice_items ADD COLUMN IF NOT EXISTS fee_policy_version_id uuid;

ALTER TABLE public.invoice_items DROP CONSTRAINT IF EXISTS invoice_items_fee_policy_version_tenant_fk;
ALTER TABLE public.invoice_items ADD CONSTRAINT invoice_items_fee_policy_version_tenant_fk
  FOREIGN KEY (fee_policy_version_id, tenant_id)
  REFERENCES public.fee_policy_versions (id, tenant_id);

-- Plain index: Prisma cannot express a partial index, and the replay drift gate
-- compares the schema (see 20261108122000 for the same case on invoices).
CREATE INDEX IF NOT EXISTS idx_invoice_items_fee_policy_version
  ON public.invoice_items (fee_policy_version_id);

COMMIT;
