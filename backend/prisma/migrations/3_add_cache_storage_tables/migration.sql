-- Keep the Prisma migration chain used by CI/self-hosted deployments aligned
-- with supabase/migrations/20260529010000_cache_rate_limit.sql. Production
-- Supabase databases may already have these tables, so every DDL operation is
-- deliberately idempotent.

CREATE TABLE IF NOT EXISTS "public"."idempotency_keys" (
    "key" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "response" JSONB,
    "status_code" INTEGER,
    "tenant_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "idx_idempotency_keys_expires_at"
    ON "public"."idempotency_keys"("expires_at");

ALTER TABLE "public"."idempotency_keys" ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS "public"."rate_limit" (
    "identifier" TEXT NOT NULL,
    "window_start" BIGINT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rate_limit_pkey" PRIMARY KEY ("identifier", "window_start")
);

CREATE INDEX IF NOT EXISTS "idx_rate_limit_expires_at"
    ON "public"."rate_limit"("expires_at");

ALTER TABLE "public"."rate_limit" ENABLE ROW LEVEL SECURITY;
