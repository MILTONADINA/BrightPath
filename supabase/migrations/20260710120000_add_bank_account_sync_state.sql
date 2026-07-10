-- Add sync-state columns to bank_accounts.
-- The sync-bank-account edge function records the last sync time and status, but
-- these columns never existed on the table — the UPDATE targeted non-existent
-- columns and (with the error unchecked) returned a silent 200, so the feature
-- was effectively dead. Add the backing columns so sync state is persisted.
ALTER TABLE "public"."bank_accounts"
  ADD COLUMN IF NOT EXISTS "last_synced_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "sync_status" TEXT DEFAULT 'never';
