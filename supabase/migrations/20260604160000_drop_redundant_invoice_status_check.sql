-- Remove the legacy, redundant invoice status CHECK constraint.
--
-- `chk_invoices_status` allowed a broader vocabulary (incl. 'sent', 'void')
-- than the canonical `invoices_status_check` added in
-- 20260604150000_normalize_invoice_status.sql. Both CHECKs apply with AND, so
-- the effective allowed set is already the canonical 7 — the legacy constraint
-- is pure redundancy. The application normalizes 'sent' -> 'pending' and
-- 'void' -> 'cancelled' (backend/src/finance/invoice-status.ts), so those
-- spellings are never persisted. Keep the canonical constraint, drop the legacy.
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS chk_invoices_status;
