-- invoices.balance is NULL on every row, which silently suppresses fee reminders.
--
-- ROOT CAUSE — a Prisma/database disagreement that cannot be satisfied as written:
--   backend/prisma/schema.prisma declares
--     balance Decimal? @default(dbgenerated("(total_amount - amount_paid)"))
--   `dbgenerated` tells Prisma "the DATABASE produces this value", so Prisma OMITS
--   the column from its INSERTs. The live column was verified to have
--   is_generated = NEVER and column_default = NULL, so the database produces
--   nothing and every Prisma-created invoice lands as NULL.
--
--   That annotation can never be honoured by a plain column DEFAULT either:
--   Postgres DEFAULT expressions CANNOT reference other columns. Expressing
--   "total_amount - amount_paid" in the schema requires either a GENERATED ALWAYS
--   column or a trigger — a design decision, not a migration detail, because
--   EIGHT backend files write `balance:` explicitly (invoice-balance.helper,
--   payment-recredit, reconciliation-credit, finance-gateway-invoice,
--   invoice-create.helper, financial-mpesa-charge.guard, finance-bank-accounts,
--   integrations-messaging-test) and GENERATED ALWAYS would make every one of
--   those writes raise an error. That decision is recorded in
--   docs/audit/MEGA_SWEEP_BACKLOG.md rather than guessed at here.
--
-- OBSERVED IMPACT (live, before this migration): all 10 rows in public.invoices had
-- balance IS NULL, including 6 with status='pending' owing 100.00–5000.00.
--
-- WHY THAT COSTS MONEY: supabase/functions/process-fee-reminders filters overdue
-- invoices with `.gt("balance", 0)`. In SQL `NULL > 0` evaluates to NULL, not true,
-- so those rows are EXCLUDED and those families silently never receive a fee
-- reminder. The backend already distrusts this column (invoices-analytics.service.ts:
-- "`balance` is a NULL-heavy generated column — derive from total - paid"); the edge
-- cron trusted it.
--
-- THIS MIGRATION DOES ONE THING: backfill the existing NULLs with the derived value,
-- so the currently-owed invoices become visible to the reminder query. It
-- deliberately does NOT add a column DEFAULT — a literal default (e.g. 0) would be
-- actively harmful, making a new unpaid invoice report a ZERO balance, which both
-- looks settled in the UI and still fails `.gt("balance", 0)`.
--
-- The durable fix is for readers to derive `total_amount - COALESCE(amount_paid,0)`
-- instead of trusting this column; that code change accompanies this migration.
--
-- COALESCE because amount_paid is nullable. One row legitimately goes negative
-- (total 0.00, amount_paid 5000.00 — an over-credited fixture): the formula is
-- applied uniformly rather than special-cased, so the data reflects reality instead
-- of concealing it.
-- Idempotent: only touches rows that are still NULL.
--
-- Replay-safe: drops the generated expression first (if present) so the migration
-- can replay cleanly from a baseline that defines balance as GENERATED ALWAYS.

-- Drop generated expression so the column becomes a plain writable field.
-- This is idempotent: IF NOT EXISTS on DROP EXPRESSION would be ideal but
-- Postgres doesn't support it; we use a DO block to handle re-replay safely.
DO $$
BEGIN
  -- Check if balance is a generated column and drop the expression.
  -- Only do this if the column IS generated, to avoid errors on re-replay
  -- where the column has already been converted.
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'invoices'
      AND column_name = 'balance'
      AND is_generated = 'ALWAYS'
  ) THEN
    ALTER TABLE public.invoices ALTER COLUMN balance DROP EXPRESSION;
  END IF;
END $$;

UPDATE public.invoices
SET balance = total_amount - COALESCE(amount_paid, 0)
WHERE balance IS NULL;
