-- Replay-drift closure (ADR-008, docs/architecture/ADR/ADR-008-MIGRATION-REPLAY-PARITY.md).
--
-- backend/prisma/schema.prisma is introspected from the hosted database and
-- declares `risk_alerts.updated_at`. No migration creates it: the baseline
-- CREATE TABLE ends at `created_at`. A from-empty replay therefore lacks the
-- column, and RiskAlertsService (acknowledge / resolve / dismiss) and
-- AnalyticsRiskService write `updated_at`, which would fail there with
-- "column does not exist".
--
-- Fully idempotent: ADD COLUMN IF NOT EXISTS makes this a no-op on the hosted
-- database, where the column already exists. Type and default are the ones
-- Prisma introspected (`DateTime? @default(now()) @db.Timestamptz(6)`).
--
-- No table is created here, so there is nothing to enable RLS on.

ALTER TABLE public.risk_alerts
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP;
