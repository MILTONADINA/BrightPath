-- Additional Supporting Tables
-- Tables referenced by Edge Functions but not found in migrations

-- =====================================================
-- 1. WebAuthn Challenges Table (for passkey registration/auth)
-- =====================================================

DROP TABLE IF EXISTS "public"."webauthn_challenges" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."webauthn_challenges" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "user_id" uuid REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "challenge" text NOT NULL,
    "type" text NOT NULL CHECK (type IN ('registration', 'authentication')),
    "expires_at" timestamptz NOT NULL,
    "temp_challenge" boolean DEFAULT false,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."webauthn_challenges" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_webauthn_challenges_user" ON "public"."webauthn_challenges" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_webauthn_challenges_expires" ON "public"."webauthn_challenges" ("expires_at");

-- =====================================================
-- 2. WebAuthn Credentials Table (stored passkeys)
-- =====================================================

DROP TABLE IF EXISTS "public"."webauthn_credentials" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."webauthn_credentials" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "credential_id" text NOT NULL UNIQUE,
    "public_key" text NOT NULL,
    "name" text DEFAULT 'Passkey',
    "counter" integer DEFAULT 0,
    "last_used_at" timestamptz,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."webauthn_credentials" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_webauthn_credentials_user" ON "public"."webauthn_credentials" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "idx_webauthn_credentials_credential_id" ON "public"."webauthn_credentials" ("credential_id");

-- =====================================================
-- 3. Webhook Logs Table (for tracking webhook events)
-- =====================================================

DROP TABLE IF EXISTS "public"."webhook_logs" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."webhook_logs" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "provider" text NOT NULL,
    "event_type" text NOT NULL,
    "event_id" text,
    "payload" jsonb,
    "processed_at" timestamptz DEFAULT now(),
    "status" text DEFAULT 'processed'
);

ALTER TABLE "public"."webhook_logs" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_webhook_logs_provider" ON "public"."webhook_logs" ("provider");
CREATE INDEX IF NOT EXISTS "idx_webhook_logs_processed" ON "public"."webhook_logs" ("processed_at");

-- =====================================================
-- 4. Import Locks Table (for bulk import locking)
-- =====================================================

DROP TABLE IF EXISTS "public"."import_locks" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."import_locks" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "entity_type" text NOT NULL,
    "locked_by" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "locked_at" timestamptz DEFAULT now(),
    "expires_at" timestamptz DEFAULT (now() + interval '30 minutes'),
    CONSTRAINT "unique_import_lock" UNIQUE ("tenant_id", "entity_type")
);

ALTER TABLE "public"."import_locks" OWNER TO "postgres";

-- =====================================================
-- 5. Import Logs Table (for tracking bulk imports)
-- =====================================================

DROP TABLE IF EXISTS "public"."import_logs" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."import_logs" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "user_id" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "type" text NOT NULL,
    "total_rows" integer DEFAULT 0,
    "created" integer DEFAULT 0,
    "updated" integer DEFAULT 0,
    "failed" integer DEFAULT 0,
    "errors" jsonb,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."import_logs" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_import_logs_tenant" ON "public"."import_logs" ("tenant_id");

-- =====================================================
-- 6. SMS Logs Table (for tracking SMS messages)
-- =====================================================

DROP TABLE IF EXISTS "public"."sms_logs" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."sms_logs" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "phone_number" text NOT NULL,
    "message" text,
    "status" text DEFAULT 'pending',
    "provider" text,
    "external_id" text,
    "error" text,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."sms_logs" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_sms_logs_tenant" ON "public"."sms_logs" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_sms_logs_created" ON "public"."sms_logs" ("created_at");

-- =====================================================
-- 7. Tenant Usage Table (for tracking feature usage)
-- =====================================================

DROP TABLE IF EXISTS "public"."tenant_usage" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."tenant_usage" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "feature_key" text NOT NULL,
    "current_usage" integer DEFAULT 0,
    "usage_limit" integer DEFAULT -1,
    "period_start" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_tenant_usage" UNIQUE ("tenant_id", "feature_key")
);

ALTER TABLE "public"."tenant_usage" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_tenant_usage_tenant" ON "public"."tenant_usage" ("tenant_id");

-- =====================================================
-- 8. Course Materials Table (for useCourseMaterials.ts)
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."course_materials" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "class_section_id" uuid REFERENCES "public"."class_sections"("id") ON DELETE SET NULL,
    "subject_id" uuid REFERENCES "public"."courses"("id") ON DELETE SET NULL,

-- Ensure subject_id exists (since table creation skipped)
    "title" text NOT NULL,
    "description" text,
    "storage_path" text NOT NULL,
    "file_type" text,
    "file_size" integer,
    "is_published" boolean DEFAULT false,
    "download_count" integer DEFAULT 0,
    "created_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

-- Ensure subject_id exists (since table creation skipped)
ALTER TABLE "public"."course_materials" ADD COLUMN IF NOT EXISTS "subject_id" uuid REFERENCES "public"."courses"("id") ON DELETE SET NULL;


ALTER TABLE "public"."course_materials" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_course_materials_tenant" ON "public"."course_materials" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_course_materials_class" ON "public"."course_materials" ("class_section_id");
CREATE INDEX IF NOT EXISTS "idx_course_materials_created_by" ON "public"."course_materials" ("created_by");

-- =====================================================
-- 9. Notifications Table (for useNotifications.ts)
-- =====================================================

DROP TABLE IF EXISTS "public"."notifications" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "tenant_id" uuid REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "type" text NOT NULL,
    "title" text NOT NULL,
    "message" text,
    "data" jsonb,
    "is_read" boolean DEFAULT false,
    "read_at" timestamptz,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."notifications" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_notifications_user" ON "public"."notifications" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_notifications_unread" ON "public"."notifications" ("user_id", "is_read") WHERE is_read = false;
CREATE INDEX IF NOT EXISTS "idx_notifications_created" ON "public"."notifications" ("created_at");

-- =====================================================
-- RLS Policies
-- =====================================================

ALTER TABLE "public"."webauthn_challenges" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."webauthn_credentials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."webhook_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."import_locks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."import_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."sms_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."tenant_usage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."course_materials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;

-- User can only access their own WebAuthn data
CREATE POLICY "webauthn_challenges_own" ON "public"."webauthn_challenges"
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "webauthn_credentials_own" ON "public"."webauthn_credentials"
    FOR ALL USING (user_id = auth.uid());

-- Notifications for own user
CREATE POLICY "notifications_own" ON "public"."notifications"
    FOR ALL USING (user_id = auth.uid());

-- =====================================================
-- Grants
-- =====================================================

GRANT ALL ON TABLE "public"."webauthn_challenges" TO "authenticated";
GRANT ALL ON TABLE "public"."webauthn_challenges" TO "service_role";
GRANT ALL ON TABLE "public"."webauthn_credentials" TO "authenticated";
GRANT ALL ON TABLE "public"."webauthn_credentials" TO "service_role";
GRANT ALL ON TABLE "public"."webhook_logs" TO "service_role";
GRANT ALL ON TABLE "public"."import_locks" TO "authenticated";
GRANT ALL ON TABLE "public"."import_locks" TO "service_role";
GRANT ALL ON TABLE "public"."import_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."import_logs" TO "service_role";
GRANT ALL ON TABLE "public"."sms_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."sms_logs" TO "service_role";
GRANT ALL ON TABLE "public"."tenant_usage" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_usage" TO "service_role";
GRANT ALL ON TABLE "public"."course_materials" TO "authenticated";
GRANT ALL ON TABLE "public"."course_materials" TO "service_role";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";
