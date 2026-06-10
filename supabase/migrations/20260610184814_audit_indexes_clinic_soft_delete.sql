-- Audit findings BDB-11 + BDB-5 (owner-approved guarded-zone batch, 2026-06-10)
--
-- BDB-11: composite indexes under the three heaviest dashboard aggregations.
-- All additive; IF NOT EXISTS keeps the migration idempotent.
CREATE INDEX IF NOT EXISTS idx_attendance_entries_tenant_created
  ON public.attendance_entries (tenant_id, created_at);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_created
  ON public.invoices (tenant_id, created_at);

CREATE INDEX IF NOT EXISTS idx_conversation_messages_conv_created
  ON public.conversation_messages (conversation_id, created_at);

-- BDB-5: clinic_visits is a medical-records table and must soft-delete like
-- the other academic/medical models. Nullable column — no backfill needed;
-- reads filter "deleted_at IS NULL" (code sweep ships with this migration).
ALTER TABLE public.clinic_visits
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_clinic_visits_deleted_at
  ON public.clinic_visits (deleted_at)
  WHERE deleted_at IS NOT NULL;
