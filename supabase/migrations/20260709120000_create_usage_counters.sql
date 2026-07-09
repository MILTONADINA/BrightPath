-- Create the usage_counters metering table.
--
-- Both backend/src/entitlements/entitlements-quota.service.ts (incrementUsage /
-- getCurrentUsage) and the public.increment_usage_counter RPC
-- (20260620090000_increment_usage_counter.sql) INSERT ... ON CONFLICT against
-- public.usage_counters, but the table was never actually created in any prior
-- migration — so POST /entitlements/quota/increment and the AI edge functions'
-- metering both errored. This creates the table with the unique key those
-- writers rely on: (tenant_id, counter_key, period_start).
--
-- Column note: entitlements writes count_value; billing writes current_value on
-- the same row (a pre-existing cross-subsystem split) — both columns are
-- provided and default to 0.

CREATE TABLE IF NOT EXISTS "public"."usage_counters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "counter_key" TEXT NOT NULL,
    "count_value" BIGINT NOT NULL DEFAULT 0,
    "current_value" BIGINT NOT NULL DEFAULT 0,
    "period_start" TIMESTAMPTZ(6) NOT NULL,
    "period_end" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "usage_counters_pkey" PRIMARY KEY ("id")
);

-- The ON CONFLICT arbiter used by both writers.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_usage_counters_tenant_key_period"
    ON "public"."usage_counters" ("tenant_id", "counter_key", "period_start");

CREATE INDEX IF NOT EXISTS "idx_usage_counters_tenant"
    ON "public"."usage_counters" ("tenant_id");

-- Tenant isolation: enable RLS (service-role writers bypass it; there is no
-- direct client access path to this table).
ALTER TABLE "public"."usage_counters" ENABLE ROW LEVEL SECURITY;
